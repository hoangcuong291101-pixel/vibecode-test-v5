import type {
  CategoryColor,
  CategoryIcon,
  CategoryKind,
  DebtKind,
  GoalIcon,
  RecurrenceFrequency,
  WalletColor,
  WalletKind,
} from 'backend/contract';

export type Wallet = {
  id: number;
  name: string;
  kind: WalletKind;
  color: WalletColor;
  openingBalance: number;
  balance: number;
  archived: boolean;
  transactionCount: number;
  monthTransactionCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Category = {
  id: number;
  kind: CategoryKind;
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
  archived: boolean;
  transactionCount: number;
};

export type TransactionType = 'income' | 'expense' | 'transfer' | 'debt_in' | 'debt_out';

export type Transaction = {
  id: number;
  type: TransactionType;
  amount: number;
  date: string;
  note: string;
  wallet: { id: number; name: string };
  toWallet: { id: number; name: string } | null;
  category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon } | null;
  debtId: number | null;
  recurringId: number | null;
  createdAt: string;
  updatedAt: string;
};

export type BudgetItem = {
  id: number;
  category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon };
  amount: number;
  spent: number;
  remaining: number;
  percent: number;
  status: 'ok' | 'near' | 'over';
};

export type BudgetsMonthResponse = {
  month: string;
  isCurrent: boolean;
  daysLeft: number | null;
  totals: { budget: number; spent: number; remaining: number; dailyAllowance: number | null };
  items: BudgetItem[];
  unbudgeted: { category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon }; spent: number }[];
  previousMonthHasBudgets: boolean;
};

export type Debt = {
  id: number;
  kind: DebtKind;
  counterparty: string;
  principal: number;
  paid: number;
  remaining: number;
  percent: number;
  startDate: string;
  dueDate: string | null;
  daysToDue: number | null;
  status: 'open' | 'overdue' | 'settled';
  note: string;
  openingWallet: { id: number; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type DebtDetail = Debt & {
  payments: { id: number; amount: number; date: string; wallet: { id: number; name: string }; note: string }[];
};

export type RecurringRule = {
  id: number;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  note: string;
  wallet: { id: number; name: string };
  toWallet: { id: number; name: string } | null;
  category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon } | null;
  frequency: RecurrenceFrequency;
  startDate: string;
  endDate: string | null;
  nextDate: string;
  paused: boolean;
  ended: boolean;
  archivedBlocked: boolean;
  createdCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Goal = {
  id: number;
  name: string;
  color: WalletColor;
  icon: GoalIcon;
  walletId: number;
  targetAmount: number;
  saved: number;
  remaining: number;
  percent: number;
  targetDate: string | null;
  monthsLeft: number | null;
  monthlyNeeded: number | null;
  status: 'active' | 'achieved' | 'overdue' | 'archived';
  achievedAt: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type GoalHistoryItem = {
  id: number;
  date: string;
  direction: 'in' | 'out';
  amount: number;
  wallet: { id: number; name: string };
  note: string;
};

export type OverviewReport = {
  month: string;
  kpis: {
    balance: { value: number; goalsBalance: number };
    income: { value: number; previous: number };
    expense: { value: number; previous: number };
    budgetRemaining: number | null;
  };
  series: { month: string; label: string; income: number; expense: number }[];
  wallets: Wallet[];
  budgets: BudgetItem[];
  recent: Transaction[];
  debtsDue: Debt[];
  upcoming: RecurringRule[];
  goals: Goal[];
  hasData: boolean;
};

export type SummaryReport = {
  period: { mode: 'month' | 'range'; month?: string; from: string; to: string; label: string };
  kpis: {
    income: { value: number; previous: number };
    expense: { value: number; previous: number };
    net: { value: number; previous: number };
    avgDailyExpense: { value: number; previous: number };
  };
  series: { month: string; label: string; income: number; expense: number }[];
  daily: { date: string; label: string; income: number; expense: number }[];
  breakdown: {
    category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon };
    amount: number;
    percent: number;
    count: number;
    previous: number;
  }[];
  totalBreakdown: number;
  top: {
    id: number;
    amount: number;
    date: string;
    note: string;
    walletName: string;
    categoryName: string;
    categoryColor: CategoryColor;
    categoryIcon: CategoryIcon;
  }[];
};

export type { Ok, Page, User } from './types';
