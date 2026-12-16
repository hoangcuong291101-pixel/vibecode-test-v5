import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { listProducts } from '../product-catalog/index';
import type { ProductItem } from '../product-catalog/index';
import { downloadStockCsv, listStockMovements } from './stock-api';
import type { StockMovementItem } from './stock-api';
import { formatDateTimeVn, formatQty, formatVnd } from '../../core/utils/format';
import { navigate, useRoute } from '../../core/router';
import PageHeader from '../../core/components/PageHeader';
import DataCard from '../../core/components/DataCard';
import LetterAvatar from '../../core/components/LetterAvatar';
import { StockBadge } from '../product-catalog/index';
import EmptyState from '../../core/components/EmptyState';
import { Button } from '../../core/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../core/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../core/components/ui/table';

const SOURCE_LABELS: Record<string, string> = {
  in: 'Phiếu nhập',
  out: 'Phiếu xuất',
  in_cancel: 'Huỷ phiếu nhập',
  out_cancel: 'Huỷ phiếu xuất',
  sale: 'Bán hàng',
  sale_cancel: 'Huỷ đơn',
};

export default function StockScreen() {
  const { current } = useWorkspace();
  const { query } = useRoute();
  const wsId = current?.id;
  const isOwner = current?.role === 'owner';

  const activeTab = query.get('tab') === 'ledger' ? 'ledger' : 'stock';
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>(() => {
    const f = query.get('f');
    return f === 'low' || f === 'out' ? f : 'all';
  });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalStockValue, setTotalStockValue] = useState(0);

  const [ledgerProductId, setLedgerProductId] = useState<number | undefined>(() => {
    const p = Number(query.get('p'));
    return p > 0 ? p : undefined;
  });
  const [ledgerPage, setLedgerPage] = useState(1);
  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);

  const loadStock = useCallback(async () => {
    if (!wsId) return;
    const res = await listProducts(wsId, { q, status: 'active', stock: stockFilter, page });
    setProducts(res.items);
    setTotal(res.total);
    setTotalStockValue(res.totalStockValue ?? 0);
  }, [wsId, q, stockFilter, page]);

  const loadLedger = useCallback(async () => {
    if (!wsId) return;
    const res = await listStockMovements(wsId, { productId: ledgerProductId, page: ledgerPage });
    setMovements(res.items);
    setLedgerTotal(res.total);
  }, [wsId, ledgerProductId, ledgerPage]);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  useEffect(() => {
    if (activeTab === 'ledger') void loadLedger();
  }, [activeTab, loadLedger]);

  async function handleExport() {
    if (!wsId) return;
    try {
      await downloadStockCsv(wsId);
      toast.success('Đã xuất tệp CSV tồn kho.');
    } catch {
      toast.error('Không xuất được CSV.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tồn kho"
        subtitle="Theo dõi số lượng tồn thực tế, mặt hàng sắp hết và sổ biến động."
        actions={
          <Button data-test="stock-export-csv" variant="outline" onClick={() => void handleExport()}>
            <Download className="mr-1.5 size-4" aria-hidden="true" />
            Xuất CSV
          </Button>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => navigate(v === 'ledger' ? '/stock?tab=ledger' : '/stock')}
      >
        <TabsList>
          <TabsTrigger value="stock">Tồn kho</TabsTrigger>
          <TabsTrigger value="ledger">Sổ kho</TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="mt-4">
          <DataCard
            search={q}
            onSearchChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            searchPlaceholder="Tìm sản phẩm…"
            page={page}
            total={total}
            onPageChange={setPage}
            toolbar={
              <div className="flex flex-wrap gap-2">
                {(['all', 'low', 'out'] as const).map((f) => (
                  <button data-test="stock-screen-action-1"
                    key={f}
                    type="button"
                    onClick={() => {
                      setStockFilter(f);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                      stockFilter === f
                        ? 'bg-[var(--color-primary-soft)] text-primary'
                        : 'bg-secondary text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {f === 'all' ? 'Tất cả' : f === 'low' ? 'Sắp hết' : 'Hết hàng'}
                  </button>
                ))}
              </div>
            }
            footer={
              isOwner && (
                <span className="text-sm font-medium text-foreground">
                  Tổng giá trị tồn: <span className="tabular-nums font-semibold">{formatVnd(totalStockValue)}</span>
                </span>
              )
            }
          >
            {products.length === 0 ? (
              <EmptyState title="Không có mặt hàng nào" hint="Thử đổi bộ lọc hoặc tạo phiếu nhập hàng." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                    <TableHead>Sản phẩm</TableHead>
                    <TableHead>Danh mục</TableHead>
                    <TableHead className="text-right">Tồn kho</TableHead>
                    <TableHead className="text-right">Ngưỡng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    {isOwner && <TableHead className="text-right">Giá nhập</TableHead>}
                    {isOwner && <TableHead className="text-right">Giá trị tồn</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setLedgerProductId(p.id);
                        navigate(`/stock?tab=ledger&p=${p.id}`);
                      }}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <LetterAvatar name={p.name} seed={p.categoryId ?? p.id} size="sm" />
                          <div>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-xs text-muted-foreground">{p.sku}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{p.categoryName ?? '—'}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatQty(p.stockQty, p.unit)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{p.lowStockThreshold}</TableCell>
                      <TableCell>
                        <StockBadge stockQty={p.stockQty} threshold={p.lowStockThreshold} />
                      </TableCell>
                      {isOwner && (
                        <TableCell className="text-right tabular-nums">{formatVnd(p.costPrice ?? 0)}</TableCell>
                      )}
                      {isOwner && (
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatVnd((p.costPrice ?? 0) * p.stockQty)}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </TabsContent>

        <TabsContent value="ledger" className="mt-4">
          <DataCard
            title="Sổ biến động kho"
            page={ledgerPage}
            total={ledgerTotal}
            onPageChange={setLedgerPage}
            toolbar={
              ledgerProductId && (
                <button data-test="stock-screen-action-2"
                  type="button"
                  onClick={() => {
                    setLedgerProductId(undefined);
                    navigate('/stock?tab=ledger');
                  }}
                  className="rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-primary"
                >
                  Đang lọc 1 sản phẩm ×
                </button>
              )
            }
          >
            {movements.length === 0 ? (
              <EmptyState title="Chưa có biến động nào" hint="Mọi phiếu nhập, xuất và đơn bán sẽ được ghi tại đây." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--color-primary-soft)] hover:bg-[var(--color-primary-soft)]">
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Sản phẩm</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Chứng từ</TableHead>
                    <TableHead className="text-right">Thay đổi</TableHead>
                    <TableHead className="text-right">Tồn sau</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-muted-foreground">{formatDateTimeVn(m.createdAt)}</TableCell>
                      <TableCell>
                        <div className="font-medium">{m.productName}</div>
                        <div className="text-xs text-muted-foreground">{m.sku}</div>
                      </TableCell>
                      <TableCell>{SOURCE_LABELS[m.sourceType] ?? m.sourceType}</TableCell>
                      <TableCell>
                        <button data-test="stock-screen-action-3"
                          type="button"
                          onClick={() => {
                            if (m.sourceType.startsWith('sale')) navigate(`/sales?id=${m.sourceId}`);
                            else navigate(`/stock/docs?id=${m.sourceId}`);
                          }}
                          className="font-medium text-primary hover:underline"
                        >
                          {m.sourceCode}
                        </button>
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold tabular-nums ${
                          m.qtyChange > 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatQty(m.balanceAfter, m.unit)}</TableCell>
                      <TableCell className="text-muted-foreground">{m.createdBy}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
