import { test as base, expect, type Page } from '@playwright/test';

export type DemoCredentials = {
  username: string;
  password: string;
};

export const DEFAULT_DEMO_CREDENTIALS: DemoCredentials = {
  username: process.env.SMOKE_DEMO_USER || 'demo',
  password: process.env.SMOKE_DEMO_PASSWORD || 'demo123',
};

export async function signInDemo(page: Page, credentials: DemoCredentials = DEFAULT_DEMO_CREDENTIALS): Promise<void> {
  const apiRes = await page.request.post('/api/auth/sign-in', {
    data: { username: credentials.username, password: credentials.password },
  });
  if (apiRes.ok()) {
    return;
  }

  // Fallback to UI sign-in if API route differs or requires form interaction
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-username').fill(credentials.username);
  await page.getByTestId('sign-in-password').fill(credentials.password);
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-form')).toBeHidden();
}

export async function signOutDemo(page: Page): Promise<void> {
  await page.request.post('/api/auth/sign-out').catch(() => {});
  await page.context().clearCookies();
}

export const test = base.extend<{
  signInDemo: (credentials?: DemoCredentials) => Promise<void>;
  signOutDemo: () => Promise<void>;
}>({
  signInDemo: async ({ page }, use) => {
    await use((credentials) => signInDemo(page, credentials));
  },
  signOutDemo: async ({ page }, use) => {
    await use(() => signOutDemo(page));
  },
});

export { expect };
