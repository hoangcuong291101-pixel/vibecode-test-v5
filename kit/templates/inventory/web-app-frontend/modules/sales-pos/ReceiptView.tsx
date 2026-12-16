import type { OrderDetail } from './orders-api';
import type { ShopSettings } from './shop-settings-api';
import { formatDateTimeVn, formatPhone, formatVnd } from '../../core/utils/format';

export default function ReceiptView({
  order,
  shopName,
  settings,
  size,
  cashGiven,
}: {
  order: OrderDetail;
  shopName: string;
  settings: ShopSettings;
  size: 'a5' | 'k80';
  cashGiven?: number;
}) {
  const isK80 = size === 'k80';
  const change = cashGiven !== undefined && cashGiven >= order.total ? cashGiven - order.total : null;

  return (
    <div data-test="receipt-view" className={`receipt-paper mx-auto ${size}`}>
      <div className="text-center">
        <div className="text-base font-semibold">{shopName}</div>
        {settings.address && <div>{settings.address}</div>}
        {settings.phone && <div>ĐT: {formatPhone(settings.phone)}</div>}
      </div>

      <div className="receipt-rule" />

      <div className="text-center font-semibold">
        <div>PHIẾU BÁN HÀNG</div>
        <div className="tabular-nums">{order.code}</div>
        {order.status === 'cancelled' && <div className="mt-1 font-bold uppercase">Đơn đã huỷ</div>}
      </div>

      <div className="mt-2 space-y-0.5">
        <div>Ngày: {formatDateTimeVn(order.createdAt)}</div>
        <div>Thu ngân: {order.createdBy}</div>
        {order.customerName && (
          <div>
            Khách: {order.customerName}
            {order.customerPhone ? ` (${formatPhone(order.customerPhone)})` : ''}
          </div>
        )}
      </div>

      <div className="receipt-rule" />

      {isK80 ? (
        <div className="space-y-2">
          {order.lines.map((l) => (
            <div key={l.productId}>
              <div className="font-medium">{l.name}</div>
              <div className="flex justify-between tabular-nums">
                <span>
                  {l.qty} × {formatVnd(l.unitPrice)}
                </span>
                <span className="font-medium">{formatVnd(l.lineTotal)}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-current/30">
              <th className="py-1">Tên hàng</th>
              <th className="py-1 text-right">SL</th>
              <th className="py-1 text-right">Đơn giá</th>
              <th className="py-1 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((l) => (
              <tr key={l.productId}>
                <td className="py-1 pr-2">{l.name}</td>
                <td className="py-1 text-right tabular-nums">{l.qty}</td>
                <td className="py-1 text-right tabular-nums">{formatVnd(l.unitPrice)}</td>
                <td className="py-1 text-right font-medium tabular-nums">{formatVnd(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="receipt-rule" />

      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between">
          <span>Tạm tính</span>
          <span>{formatVnd(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between">
            <span>Giảm giá</span>
            <span>-{formatVnd(order.discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-sm font-bold">
          <span>Tổng cộng</span>
          <span>{formatVnd(order.total)}</span>
        </div>
        <div className="flex justify-between">
          <span>Thanh toán</span>
          <span>{order.paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}</span>
        </div>
        {cashGiven !== undefined && order.paymentMethod === 'cash' && (
          <>
            <div className="flex justify-between">
              <span>Khách đưa</span>
              <span>{formatVnd(cashGiven)}</span>
            </div>
            {change !== null && (
              <div className="flex justify-between">
                <span>Tiền thừa</span>
                <span>{formatVnd(change)}</span>
              </div>
            )}
          </>
        )}
      </div>

      {settings.receiptFooter && (
        <>
          <div className="receipt-rule" />
          <div className="whitespace-pre-line text-center">{settings.receiptFooter}</div>
        </>
      )}
    </div>
  );
}
