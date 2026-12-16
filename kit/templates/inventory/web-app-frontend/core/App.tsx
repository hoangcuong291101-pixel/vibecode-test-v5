// Chỗ nối FE của template inventory (mỏng, viết riêng cho template).
import { Package } from 'lucide-react';
import { Toaster } from 'sonner';
import { configureAuthBrand } from './hooks';
import { WorkspaceGate, useWorkspace } from './workspace/WorkspaceGate';
import { useRoute, navigate } from './router';
import PageHeader from './components/PageHeader';
import { Button } from './components/ui/button';
import './styles/print.css';

import { AuthGate } from '../modules/auth/index';
import { AccountScreen } from '../modules/account/index';
import { CatalogScreen, ProductsScreen } from '../modules/product-catalog/index';
import {
  StockCountEditScreen,
  StockCountsScreen,
  StockDocFormScreen,
  StockDocsScreen,
  StockScreen,
} from '../modules/stock/index';
import { CustomersScreen, OrdersScreen, PosScreen } from '../modules/sales-pos/index';
import { DashboardScreen, ReportsScreen } from '../modules/reports/index';
import { GlobalSearch, SettingsScreen, ShopLayout, StartScreen, StockAlertBell } from '../modules/shop-shell/index';

configureAuthBrand({
  headline: 'Bán hàng nhanh, kiểm soát tồn kho rõ ràng.',
  icon: Package,
  benefits: [
    { text: 'Bán hàng tại quầy (POS) và in hoá đơn A5 / K80' },
    { text: 'Nhập xuất kho, kiểm kho và cảnh báo sắp hết hàng' },
    { text: 'Theo dõi doanh thu, lãi gộp và khách hàng thân thiết' },
  ],
});

function Placeholder({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} subtitle={subtitle} />
    </div>
  );
}

function ForbiddenScreen() {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-card p-8 text-center">
      <h1 className="text-xl font-semibold text-foreground">Bạn không có quyền xem trang này.</h1>
      <p className="mt-2 text-sm text-muted-foreground">Chỉ chủ cửa hàng mới xem được báo cáo.</p>
      <Button data-test="app-action-1" className="mt-4" onClick={() => navigate('/')}>
        Về Tổng quan
      </Button>
    </div>
  );
}

function AppRouter() {
  const { path } = useRoute();
  const { current } = useWorkspace();

  if (path === '/start' || !current) {
    return <StartScreen />;
  }

  const isOwner = current.role === 'owner';

  function renderScreen() {
    switch (path) {
      case '/':
        return <DashboardScreen />;
      case '/sales/new':
        return <PosScreen />;
      case '/sales':
        return <OrdersScreen />;
      case '/customers':
        return <CustomersScreen />;
      case '/stock':
        return <StockScreen />;
      case '/stock/docs':
        return <StockDocsScreen />;
      case '/stock/new':
        return <StockDocFormScreen />;
      case '/stock/counts':
        return <StockCountsScreen />;
      case '/stock/counts/edit':
        return <StockCountEditScreen />;
      case '/products':
        return <ProductsScreen />;
      case '/catalog':
        return <CatalogScreen />;
      case '/reports':
        return isOwner ? <ReportsScreen /> : <ForbiddenScreen />;
      case '/settings':
        return <SettingsScreen />;
      case '/account':
        return <AccountScreen />;
      default:
        return <Placeholder title="Không tìm thấy trang" subtitle="Đường dẫn không tồn tại." />;
    }
  }

  return (
    <ShopLayout topSearch={<GlobalSearch />} topBell={<StockAlertBell />}>
      {renderScreen()}
    </ShopLayout>
  );
}

export default function App() {
  return (
    <>
      <AuthGate>
        <WorkspaceGate>
          <AppRouter />
        </WorkspaceGate>
      </AuthGate>
      <Toaster position="top-right" richColors />
    </>
  );
}
