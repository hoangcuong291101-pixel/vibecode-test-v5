export type RouteDefinition = {
  path: string;
  sampleParams?: Record<string, string | number>;
  auth?: boolean;
  name?: string;
};

export const routes: RouteDefinition[] = [
  { path: '/', auth: false, name: 'home' },
];
