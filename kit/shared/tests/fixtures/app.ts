import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export function uniqueName(prefix: string) {
  return `${prefix}.${randomUUID().slice(0, 8)}`;
}

export function uniqueUsername() {
  return `e2e${randomUUID().slice(0, 8)}`;
}

export async function signIn(page: Page, username = 'demo', password = 'demo123') {
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-username').fill(username);
  await page.getByTestId('sign-in-password').fill(password);
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('app-main')).toBeVisible();
}

// Setup through the actual API, leaving the browser context signed in as the new account.
export async function newAccount(page: Page, displayName = 'Người kiểm thử') {
  const username = uniqueUsername();
  const response = await page.request.post('/api/auth/sign-up', {
    data: { username, displayName, password: 'demo123' },
  });
  expect(response.status()).toBe(201);
  return { username, displayName };
}

export async function newWorkspace(page: Page, name = uniqueName('Nhóm thử')) {
  const response = await page.request.post('/api/workspaces', { data: { name } });
  expect(response.status()).toBe(201);
  return (await response.json()) as { id: number; name: string };
}

export async function showSidebar(page: Page) {
  await expect(page.getByTestId('app-main')).toBeVisible();
  const menu = page.getByTestId('app-open-menu');
  if (await menu.isVisible()) {
    await menu.click();
    return page.getByTestId('app-drawer');
  }
  return page.getByTestId('app-sidebar');
}

export async function selectOption(trigger: Locator, name: string | RegExp) {
  await trigger.click();
  await trigger.page().getByRole('option', { name, exact: typeof name === 'string' }).click();
}

export async function expectFitsViewport(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

// Records every write request (not GET/HEAD) the page sends to /api/. Form checks assert this stays empty.
export function watchWrites(page: Page) {
  const writes: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && !['GET', 'HEAD'].includes(request.method())) writes.push(`${request.method()} ${pathname}`);
  });
  return writes;
}

// Holds matching write requests (GET passes) until release() is called, so busy states and double submits can be observed.
export async function holdRequests(page: Page, url: string | RegExp) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(url, async (route) => {
    if (!['GET', 'HEAD'].includes(route.request().method())) await gate;
    await route.continue();
  });
  return release;
}

// Pastes text into a field through a real paste event (single-line inputs drop line breaks typed or filled).
export async function pasteText(field: Locator, text: string) {
  await field.fill('');
  await field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

// An input row of a form check: `paste` sends the value through a paste event instead of fill.
export type FieldInput = string | { paste: string };

export async function enter(field: Locator, input: FieldInput) {
  if (typeof input === 'string') await field.fill(input);
  else await pasteText(field, input.paste);
}

export function describeInput(input: FieldInput) {
  const value = typeof input === 'string' ? input : input.paste;
  const shown = JSON.stringify(value);
  return shown.length > 40 ? `${shown.slice(0, 20)}… (${[...value].length} ký tự)` : shown;
}

export function inWorkspace(workspaceId: number) {
  return { 'X-Workspace-Id': String(workspaceId) };
}

// A second signed-in API client (its own cookies), for actions by another account. Dispose it when done.
export async function otherAccount(displayName = 'Thành viên thử'): Promise<{ api: APIRequestContext; username: string; displayName: string }> {
  const api = await request.newContext({ baseURL: test.info().project.use.baseURL });
  const username = uniqueUsername();
  const response = await api.post('/api/auth/sign-up', { data: { username, displayName, password: 'demo123' } });
  expect(response.status()).toBe(201);
  return { api, username, displayName };
}

// Invites a new account into the page account's workspace and accepts through the API. Returns the member's user id.
export async function addMember(page: Page, workspaceId: number, displayName = 'Thành viên thử') {
  const other = await otherAccount(displayName);
  const invite = await page.request.post('/api/workspace/invitations', { headers: inWorkspace(workspaceId), data: { username: other.username } });
  expect(invite.ok()).toBeTruthy();
  const { id } = (await invite.json()) as { id: number };
  expect((await other.api.patch(`/api/invitations/${id}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
  await other.api.dispose();
  const members = (await (await page.request.get('/api/workspace/members', { headers: inWorkspace(workspaceId) })).json()) as { items: { userId: number; username: string }[] };
  const member = members.items.find((item) => item.username === other.username);
  expect(member).toBeTruthy();
  return { userId: member!.userId, username: other.username, displayName };
}
