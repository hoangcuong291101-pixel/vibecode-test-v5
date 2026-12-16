export type RouteDefinition = {
  path: string;
  sampleParams?: Record<string, string | number>;
  auth?: boolean;
  name?: string;
};

export const routes: RouteDefinition[] = [
  { path: '/sign-in', auth: false, name: 'sign-in' },
  { path: '/sign-up', auth: false, name: 'sign-up' },
  { path: '/', auth: true, name: 'my-tasks' },
  { path: '/notes', auth: true, name: 'notes' },
  { path: '/notifications', auth: true, name: 'notifications' },
  { path: '/search', auth: true, name: 'search' },
  { path: '/account', auth: true, name: 'account' },
  { path: '/teams/:id', sampleParams: { id: 1 }, auth: true, name: 'team' },
];

