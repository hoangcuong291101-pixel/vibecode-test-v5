export type RouteDefinition = {
  path: string;
  sampleParams?: Record<string, string | number>;
  auth?: boolean;
  name?: string;
};

export const routes: RouteDefinition[] = [
  { path: '/sign-in', auth: false, name: 'sign-in' },
  { path: '/sign-up', auth: false, name: 'sign-up' },
  { path: '/careers/:slug', sampleParams: { slug: 'hoa-sen' }, auth: false, name: 'careers' },
  { path: '/careers/:slug/:jobId', sampleParams: { slug: 'hoa-sen', jobId: 1 }, auth: false, name: 'careers-job' },
  { path: '/', auth: true, name: 'dashboard' },
  { path: '/jobs', auth: true, name: 'jobs' },
  { path: '/jobs/new', auth: true, name: 'job-new' },
  { path: '/jobs/:id', sampleParams: { id: 1 }, auth: true, name: 'job' },
  { path: '/jobs/:id/edit', sampleParams: { id: 1 }, auth: true, name: 'job-edit' },
  { path: '/pipeline', auth: true, name: 'pipeline' },
  { path: '/pipeline/:id', sampleParams: { id: 1 }, auth: true, name: 'pipeline-job' },
  { path: '/candidates', auth: true, name: 'candidates' },
  { path: '/candidates/:id', sampleParams: { id: 1 }, auth: true, name: 'candidate' },
  { path: '/interviews', auth: true, name: 'interviews' },
  { path: '/people', auth: true, name: 'people' },
  { path: '/people/:id', sampleParams: { id: 1 }, auth: true, name: 'person' },
  { path: '/settings', auth: true, name: 'settings' },
  { path: '/account', auth: true, name: 'account' },
  { path: '/start', auth: true, name: 'start' },
];
