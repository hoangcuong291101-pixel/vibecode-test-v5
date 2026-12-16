import { expect, test } from '@playwright/test';
import { describeInput, holdRequests, newAccount, newWorkspace, selectOption, signIn, watchWrites } from "../../../../tests/fixtures/app";

const NAME_EMPTY = 'Vui lòng nhập tên đăng nhập.';

test('mời nhiều người gồm tên chưa có tài khoản và điền sẵn từ liên kết', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('Clipboard unavailable')) },
    });
  });
  const { username } = await newAccount(guest);
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const fresh = `fresh${Date.now().toString(36)}`;
  await page.goto(`/#/teams/${id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  const sheet = page.getByTestId('team-invite-sheet');
  await sheet.getByTestId('team-invite-username').fill(username);
  await sheet.getByTestId('team-invite-username').press('Enter');
  await expect(sheet.getByTestId('team-invite-person')).toHaveCount(1);
  await sheet.getByTestId('team-invite-username').fill(fresh);
  await sheet.getByTestId('team-invite-add').click();
  await expect(sheet.getByTestId('team-invite-person')).toHaveCount(2);
  await sheet.getByTestId('team-invite-submit').click();
  await expect(page.getByTestId('team-invite-link-notice')).toBeVisible();
  const copyInvite = page.getByRole('button', { name: 'Sao chép liên kết đăng ký' });
  await expect(copyInvite.locator('svg')).toBeVisible();
  await expect(copyInvite).toHaveCount(1);
  await expect(page.getByTestId('team-members-revoke').first().locator('svg')).toBeVisible();
  await copyInvite.click();
  const link = page.getByTestId('team-invite-copy-url');
  await expect(link).toHaveValue(/#\/sign-up\?invite=/);
  await guest.goto(await link.inputValue());
  await expect(guest.getByTestId('sign-up-username')).toHaveValue(fresh);
  await expect(guest.getByTestId('sign-up-username')).toHaveAttribute('readonly', '');
  await guest.getByTestId('sign-up-display-name').fill('Người mới');
  await guest.getByTestId('sign-up-password').fill('demo123');
  await guest.getByTestId('sign-up-submit').click();
  await expect(guest.getByTestId('my-tasks-title')).toBeVisible();
  const pending = await guest.request.get('/api/invitations');
  expect((await pending.json()).items).toHaveLength(1);
  await guest.close();
});

test('chuyển quyền từ menu thành viên và cập nhật quyền chủ cũ', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  const { username } = await newAccount(guest);
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const headers = { 'X-Workspace-Id': String(id) };
  const invited = await page.request.post('/api/workspace/invitations', { headers, data: { username } });
  const { id: invitationId } = await invited.json();
  expect((await guest.request.patch(`/api/invitations/${invitationId}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
  await guest.close();
  await page.goto(`/#/teams/${id}?tab=members`);
  const member = page.getByTestId('team-members-row').filter({ hasText: `@${username}` });
  await member.getByTestId('team-members-menu').click();
  await expect(page.getByTestId('team-members-transfer').locator('svg')).toBeVisible();
  await page.getByTestId('team-members-transfer').click();
  await expect(page.getByTestId('team-transfer-dialog')).toContainText('Bạn sẽ giữ vai trò Quản lý.');
  await expect(page.getByTestId('team-transfer-submit').locator('svg')).toBeVisible();
  await page.getByTestId('team-transfer-submit').click();
  await expect(member).toContainText('Chủ nhóm');
  await expect(page.getByTestId('team-members-menu')).toHaveCount(0);
});

test('bảng thành viên, bảng quyền và quyền chỉnh vai trò', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/1');
  await page.getByTestId('team-tab-members').click();
  await expect(page.getByRole('columnheader', { name: 'Tên đăng nhập' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Quá hạn' })).toBeVisible();
  await expect(page.getByText('Vai trò và quyền', { exact: true })).toBeVisible();
  await expect(page.getByTestId('team-members-row')).toHaveCount(4);
  await expect(page.getByTestId('team-members-role')).toHaveCount(3);
  await page.goto('/#/teams/2?tab=members');
  await expect(page.getByTestId('team-members-invite')).toBeVisible();
  await expect(page.getByTestId('team-members-role')).toHaveCount(0);
});

test('mời một tài khoản, thấy lời mời đang chờ và thu hồi', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  const { username, displayName } = await newAccount(guest);
  await guest.close();
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.goto(`/#/teams/${id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  const sheet = page.getByTestId('team-invite-sheet');
  await sheet.getByTestId('team-invite-submit').click();
  await expect(sheet.getByTestId('team-invite-send-error')).toHaveText('Hãy thêm ít nhất một người.');
  await sheet.getByTestId('team-invite-username').fill(username);
  await sheet.getByTestId('team-invite-add').click();
  await sheet.getByTestId('team-invite-submit').click();
  await expect(sheet).toBeHidden();
  const invitation = page.getByTestId('team-members-invitation');
  await expect(invitation).toContainText(displayName);
  await invitation.getByTestId('team-members-revoke').click();
  await expect(invitation).toHaveCount(0);
});

test('chủ nhóm đổi vai trò và xoá thành viên trên nhóm thử', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  const { username } = await newAccount(guest, 'Khách kiểm thử');
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const headers = { 'X-Workspace-Id': String(id) };
  const invite = await page.request.post('/api/workspace/invitations', { headers, data: { username } });
  expect(invite.status()).toBe(201);
  const { id: invitationId } = await invite.json();
  const accepted = await guest.request.patch(`/api/invitations/${invitationId}`, { data: { action: 'accept' } });
  expect(accepted.ok()).toBeTruthy();
  await guest.close();
  await page.goto(`/#/teams/${id}?tab=members`);
  const member = page.getByTestId('team-members-row').filter({ hasText: `@${username}` });
  const role = member.getByTestId('team-members-role');
  await expect(role).toContainText('Thành viên');
  await role.click();
  await expect(page.getByRole('option')).toHaveText(['Quản lý', 'Thành viên']);
  await page.keyboard.press('Escape');
  const writes = watchWrites(page);
  await selectOption(role, 'Quản lý');
  await expect(role).toContainText('Quản lý');
  await expect.poll(() => writes).toEqual([expect.stringMatching(/^PATCH \/api\/workspace\/members\/\d+$/)]);
  await selectOption(role, 'Thành viên');
  await expect(role).toContainText('Thành viên');
  await expect.poll(() => writes.length).toBe(2);
  await member.getByTestId('team-members-menu').click();
  await page.getByTestId('team-members-remove').click();
  await page.getByTestId('confirm-submit').click();
  await expect(member).toHaveCount(0);
});

test('mời thành viên: ô trống, chỉ dấu cách, chỉ @ báo lỗi dưới ô, không gửi request; lỗi máy chủ dưới ô', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  const { username: memberName } = await newAccount(guest, 'Thành viên sẵn');
  const { username: pendingName } = await newAccount(guest, 'Đang chờ');
  const { username: freshName, displayName: freshDisplay } = await newAccount(guest, 'Người mới');
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const headers = { 'X-Workspace-Id': String(id) };
  const invited = await page.request.post('/api/workspace/invitations', { headers, data: { username: memberName } });
  expect(invited.status()).toBe(201);
  const { id: invitationId } = await invited.json();
  // guest is now signed in as the last account; sign in as the member to accept.
  await guest.request.post('/api/auth/sign-in', { data: { username: memberName, password: 'demo123' } });
  expect((await guest.request.patch(`/api/invitations/${invitationId}`, { data: { action: 'accept' } })).ok()).toBeTruthy();
  expect((await page.request.post('/api/workspace/invitations', { headers, data: { username: pendingName } })).status()).toBe(201);
  await guest.close();

  await page.goto(`/#/teams/${id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  const sheet = page.getByTestId('team-invite-sheet');
  const field = sheet.getByTestId('team-invite-username');
  const submit = sheet.getByTestId('team-invite-submit');
  const writes = watchWrites(page);
  for (const input of ['', '   ', '@', ' @ ']) {
    await test.step(describeInput(input), async () => {
      await field.fill(input);
      await sheet.getByTestId('team-invite-add').click();
      await expect(sheet.getByTestId('team-invite-username-error')).toHaveText(NAME_EMPTY);
      await expect(field).toBeFocused();
    });
  }
  for (const invalid of ['abc.def', 'abc_def']) {
    await field.fill(invalid);
    await sheet.getByTestId('team-invite-add').click();
    await expect(sheet.getByTestId('team-invite-username-error')).toHaveText('Tên đăng nhập không đúng định dạng (ví dụ: abc123).');
  }
  await field.pressSequentially('a');
  await expect(sheet.getByTestId('team-invite-username-error')).toHaveCount(0);
  expect(writes).toEqual([]);

  const serverRows: [string, string][] = [
    [` @${memberName.toUpperCase()} `, 'Tài khoản này đã ở trong nhóm.'],
    [pendingName, 'Tài khoản này đã có lời mời đang chờ.'],
  ];
  for (const [input, message] of serverRows) {
    await test.step(`máy chủ: ${message}`, async () => {
      writes.length = 0;
      await field.fill(input);
      await field.press('Enter');
      await expect(sheet.getByTestId('team-invite-person')).toHaveCount(1);
      await submit.click();
      await expect(sheet.getByTestId('team-invite-person-error')).toHaveText(message);
      expect(writes).toEqual(['POST /api/workspace/invitations/lookup', 'POST /api/workspace/invitations']);
      await sheet.getByTestId('team-invite-remove').click();
    });
  }

  writes.length = 0;
  await field.fill(` @${freshName.toUpperCase()} `);
  await field.press('Enter');
  await expect(sheet.getByTestId('team-invite-person')).toHaveCount(1);
  writes.length = 0;
  const release = await holdRequests(page, '**/api/workspace/invitations');
  await submit.dblclick();
  await expect(submit).toHaveText('Đang gửi…');
  release();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId('team-members-invitation').filter({ hasText: freshDisplay })).toHaveCount(1);
  expect(writes).toEqual(['POST /api/workspace/invitations']);
});
