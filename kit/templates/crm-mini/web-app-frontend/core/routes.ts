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
  { path: '/deals', auth: true, name: 'deals' },
  { path: '/deals/:id', sampleParams: { id: 1 }, auth: true, name: 'deal-detail' },
  { path: '/contacts', auth: true, name: 'contacts' },
  { path: '/contacts/:id', sampleParams: { id: 1 }, auth: true, name: 'contact-detail' },
  { path: '/follow-ups', auth: true, name: 'follow-ups' },
  { path: '/settings/pipeline', auth: true, name: 'pipeline-settings' },
  { path: '/teams/:id', sampleParams: { id: 1 }, auth: true, name: 'team' },
  { path: '/account', auth: true, name: 'account' },
];
