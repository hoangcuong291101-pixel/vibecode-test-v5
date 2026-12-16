// Chỗ nối FE của template cashbook (mỏng, viết riêng cho template).
import { BarChart3, PiggyBank, Wallet } from 'lucide-react';
import { Toaster } from 'sonner';
import { configureAuthBrand } from './hooks';
import { AuthGate } from '../modules/auth/index';
import { AccountScreen } from '../modules/account/index';
import { useRoute } from './router';
import CashbookLayout from './layouts/CashbookLayout';
import { OverviewScreen, ReportsScreen } from '../modules/reports/index';
import {
  CategoriesScreen,
  QuickAddProvider,
  TransactionsScreen,
  WalletsScreen,
} from '../modules/wallet-ledger/index';
import { BudgetsScreen, GoalsScreen } from '../modules/budgets-goals/index';
import { DebtsScreen } from '../modules/debts/index';

configureAuthBrand({
  headline: 'Ghi thu chi trong vài giây, nắm rõ tiền ở mọi ví.',
  icon: Wallet,
  benefits: [
    { icon: Wallet, text: 'Theo dõi số dư từng ví, thu chi và chuyển ví chính xác' },
    { icon: PiggyBank, text: 'Ngân sách tháng, mục tiêu tiết kiệm và giao dịch định kỳ' },
    { icon: BarChart3, text: 'Quản lý công nợ và báo cáo thu chi trực quan theo tháng' },
  ],
});

function AppRouter() {
  const { path } = useRoute();

  function renderScreen() {
    switch (path) {
      case '/':
        return <OverviewScreen />;
      case '/transactions':
        return <TransactionsScreen />;
      case '/wallets':
        return <WalletsScreen />;
      case '/debts':
        return <DebtsScreen />;
      case '/budgets':
        return <BudgetsScreen />;
      case '/goals':
        return <GoalsScreen />;
      case '/reports':
        return <ReportsScreen />;
      case '/categories':
        return <CategoriesScreen />;
      case '/account':
        return <AccountScreen />;
      default:
        return <OverviewScreen />;
    }
  }

  return (
    <QuickAddProvider>
      <CashbookLayout>{renderScreen()}</CashbookLayout>
    </QuickAddProvider>
  );
}

export default function App() {
  return (
    <>
      <AuthGate>
        <AppRouter />
      </AuthGate>
      <Toaster position="top-right" richColors />
    </>
  );
}
