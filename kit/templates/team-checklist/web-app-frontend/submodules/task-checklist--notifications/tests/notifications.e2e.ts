import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { holdRequests, inWorkspace, newAccount, otherAccount, uniqueName, watchWrites } from "../../../../tests/fixtures/app";

// Another account creates a team and invites the page account. Returns that owner's API client (dispose it).
async function inviteFromOwner(page: Page, username: string) {
  const owner = await otherAccount('Chủ nhóm thử');
  const created = await owner.api.post('/api/workspaces', { data: { name: uniqueName('Nhóm mời') } });
  expect(created.status()).toBe(201);
  const team = (await created.json()) as { id: number; name: string };
  const invite = await owner.api.post('/api/workspace/invitations', { headers: inWorkspace(team.id), data: { username } });
  expect(invite.ok()).toBeTruthy();
  const { id: invitationId } = (await invite.json()) as { id: number };
  return { owner: owner.api, team, invitationId };
}

async function joinAndAssign(page: Page, owner: APIRequestContext, teamId: number, invitationId: number, username: string, count: number) {
  expect((await page.request.patch(`/api/invitations/${invitationId}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
  const members = (await (await owner.get('/api/workspace/members', { headers: inWorkspace(teamId) })).json()) as { items: { userId: number; username: string }[] };
  const assigneeId = members.items.find((item) => item.username === username)!.userId;
  for (let index = 1; index <= count; index++) {
    const response = await owner.post('/api/tasks', { headers: inWorkspace(teamId), data: { title: `Việc giao ${index}`, assigneeId } });
    expect(response.status()).toBe(201);
  }
}

test('thông báo trống, đọc lời mời và chấp nhận', async ({ page }) => {
  const { username } = await newAccount(page);
  await page.goto('/#/notifications');
  await expect(page.getByTestId('notifications-empty')).toContainText('Chưa có thông báo.');
  const { owner, team } = await inviteFromOwner(page, username);
  await owner.dispose();
  await page.reload();
  const row = page.getByTestId('notifications-row');
  await expect(row).toContainText(team.name);
  await expect(row.getByTestId('notifications-unread')).toBeVisible();
  const notificationId = await row.getAttribute('data-id');
  const read = page.waitForRequest((request) => request.method() === 'PATCH' && new URL(request.url()).pathname.startsWith('/api/notifications/'));
  await row.click();
  const readRequest = await read;
  expect(new URL(readRequest.url()).pathname).toBe(`/api/notifications/${notificationId}`);
  expect(readRequest.postDataJSON()).toEqual({ read: true });
  const invitation = page.getByTestId('invitation-sheet');
  await expect(invitation.getByTestId('invitation-team')).toHaveText(team.name);
  const writes = watchWrites(page);
  const release = await holdRequests(page, '**/api/invitations/*');
  await invitation.getByTestId('invitation-accept').dblclick();
  await expect(invitation.getByTestId('invitation-accept')).toHaveText('Đang vào nhóm…');
  release();
  await expect(invitation).toBeHidden();
  expect(writes.filter((item) => item.startsWith('PATCH /api/invitations/'))).toHaveLength(1);
  await expect(row.getByTestId('notifications-unread')).toHaveCount(0);
  await page.goto('/#/account');
  await expect(page.getByTestId('account-team')).toContainText(team.name);
});

test('lời mời: từ chối gửi một request; lời mời bị thu hồi khi đang mở báo đúng câu', async ({ page }) => {
  const { username } = await newAccount(page);
  const first = await inviteFromOwner(page, username);
  const second = await inviteFromOwner(page, username);
  await page.goto('/#/notifications');
  const rows = page.getByTestId('notifications-row');
  const invitation = page.getByTestId('invitation-sheet');

  await rows.filter({ hasText: first.team.name }).click();
  await expect(invitation.getByTestId('invitation-team')).toHaveText(first.team.name);
  const writes = watchWrites(page);
  await invitation.getByTestId('invitation-decline').dblclick();
  await expect(invitation).toBeHidden();
  expect(writes).toEqual([`PATCH /api/invitations/${first.invitationId}`]);
  await expect(page.getByText('Đã từ chối.')).toBeVisible();

  await rows.filter({ hasText: second.team.name }).click();
  await expect(invitation.getByTestId('invitation-team')).toHaveText(second.team.name);
  const revoked = await second.owner.delete(`/api/workspace/invitations/${second.invitationId}`, { headers: inWorkspace(second.team.id) });
  expect(revoked.ok()).toBeTruthy();
  await invitation.getByTestId('invitation-accept').click();
  await expect(invitation.getByTestId('invitation-error')).toHaveText('Lời mời này không còn hiệu lực.');
  await expect(invitation).toBeVisible();
  await first.owner.dispose();
  await second.owner.dispose();
});

test('phân trang: trang 1 và trang 2 gửi đúng số trang; bấm thông báo giao việc mở việc và bỏ chấm chưa đọc', async ({ page }) => {
  const { username } = await newAccount(page);
  const { owner, team, invitationId } = await inviteFromOwner(page, username);
  await joinAndAssign(page, owner, team.id, invitationId, username, 21);
  await owner.dispose();
  const pages: (string | null)[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/notifications') pages.push(url.searchParams.get('page'));
  });
  await page.goto('/#/notifications');
  const rows = page.getByTestId('notifications-row');
  await expect(rows).toHaveCount(20);
  expect(pages).toEqual(['1']);
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(rows).toHaveCount(2);
  expect(pages).toEqual(['1', '2']);
  await expect(page.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  await page.getByRole('button', { name: 'Trang trước' }).click();
  await expect(rows).toHaveCount(20);

  const assigned = rows.filter({ hasText: 'đã giao cho bạn việc “Việc giao 21”' });
  await assigned.click();
  await expect(page.getByTestId('task-edit-sheet').getByTestId('task-form-title')).toHaveValue('Việc giao 21');
  await page.keyboard.press('Escape');
  await page.goto('/#/notifications');
  await expect(assigned.getByTestId('notifications-unread')).toHaveCount(0);
});

test('đánh dấu đã đọc hết không gửi nội dung, bấm hai lần chỉ một request; lỗi ghi hiện câu server và vẫn mở đích', async ({ page }) => {
  const { username } = await newAccount(page);
  const { owner, team, invitationId } = await inviteFromOwner(page, username);
  await joinAndAssign(page, owner, team.id, invitationId, username, 2);
  await owner.dispose();
  await page.goto('/#/notifications');
  const rows = page.getByTestId('notifications-row');
  await expect(rows).toHaveCount(3);

  await page.route('**/api/notifications/*', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Không tìm thấy thông báo này.' }) })
      : route.continue(),
  );
  await rows.filter({ hasText: 'Việc giao 1”' }).click();
  await expect(page.getByText('Không tìm thấy thông báo này.')).toBeVisible();
  await expect(page.getByTestId('task-edit-sheet').getByTestId('task-form-title')).toHaveValue('Việc giao 1');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('task-edit-sheet')).toBeHidden();
  await page.unroute('**/api/notifications/*');
  await expect(rows).toHaveCount(3);
  await expect(page.getByTestId('notifications-unread')).toHaveCount(3);

  const writes = watchWrites(page);
  const readAll = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/notifications/read-all');
  const release = await holdRequests(page, '**/api/notifications/read-all');
  await page.getByTestId('notifications-read-all').dblclick();
  release();
  expect((await readAll).postData()).toBeNull();
  await expect(page.getByTestId('notifications-read-all')).toHaveCount(0);
  await expect(page.getByTestId('notifications-unread')).toHaveCount(0);
  expect(writes).toEqual(['POST /api/notifications/read-all']);
});
