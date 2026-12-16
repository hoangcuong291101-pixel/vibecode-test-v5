export type RouteDefinition = {
  path: string;
  sampleParams?: Record<string, string | number>;
  auth?: boolean;
  name?: string;
};

export const routes: RouteDefinition[] = [
  { path: '/sign-in', auth: false, name: 'sign-in' },
  { path: '/sign-up', auth: false, name: 'sign-up' },
  { path: '/', auth: true, name: 'dashboard' },
  { path: '/sales/new', auth: true, name: 'pos' },
  { path: '/sales', auth: true, name: 'orders' },
  { path: '/customers', auth: true, name: 'customers' },
  { path: '/stock', auth: true, name: 'stock' },
  { path: '/stock/docs', auth: true, name: 'stock-docs' },
  { path: '/stock/new', auth: true, name: 'stock-new' },
  { path: '/stock/counts', auth: true, name: 'stock-counts' },
  { path: '/stock/counts/edit', auth: true, name: 'stock-counts-edit' },
  { path: '/products', auth: true, name: 'products' },
  { path: '/catalog', auth: true, name: 'catalog' },
  { path: '/reports', auth: true, name: 'reports' },
  { path: '/settings', auth: true, name: 'settings' },
  { path: '/account', auth: true, name: 'account' },
  { path: '/start', auth: true, name: 'start' },
];
