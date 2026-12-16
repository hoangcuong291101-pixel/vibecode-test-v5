export type RouteDefinition = {
  path: string;
  sampleParams?: Record<string, string | number>;
  auth?: boolean;
  name?: string;
};

export const routes: RouteDefinition[] = [
  { path: '/sign-in', auth: false, name: 'sign-in' },
  { path: '/sign-up', auth: false, name: 'sign-up' },
  { path: '/', auth: true, name: 'overview' },
  { path: '/transactions', auth: true, name: 'transactions' },
  { path: '/wallets', auth: true, name: 'wallets' },
  { path: '/debts', auth: true, name: 'debts' },
  { path: '/budgets', auth: true, name: 'budgets' },
  { path: '/goals', auth: true, name: 'goals' },
  { path: '/reports', auth: true, name: 'reports' },
  { path: '/categories', auth: true, name: 'categories' },
  { path: '/account', auth: true, name: 'account' },
];
