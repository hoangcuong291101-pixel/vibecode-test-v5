import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { describeInput, expectFitsViewport, holdRequests, newAccount, showSidebar, signIn, uniqueName, watchWrites } from '../../../../tests/fixtures/app';

test('menu, quyền thấy nhóm và đăng xuất', async ({ page }) => {
  await signIn(page);
  let sidebar = await showSidebar(page);
  await expect(sidebar.getByTestId('sidebar-team')).toHaveCount(2);
  await expect(sidebar.getByTestId('sidebar-team').filter({ hasText: 'Dự án Website' })).toHaveCount(0);
  await sidebar.getByTestId('sidebar-notes').click();
  await expect(page.getByTestId('notes-title')).toBeVisible();
  await expectFitsViewport(page);
  sidebar = await showSidebar(page);
  await sidebar.getByTestId('sidebar-account').click();
  await expect(page.getByTestId('account-title')).toBeVisible();
  sidebar = await showSidebar(page);
  await sidebar.getByTestId('sidebar-sign-out').click();
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
});

test('tài khoản mới tạo nhóm từ thanh bên', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/');
  await expect(page.getByTestId('my-tasks-empty')).toBeVisible();
  let sidebar = await showSidebar(page);
  await expect(sidebar.getByTestId('sidebar-teams-empty')).toBeVisible();
  await expect(sidebar.getByTestId('sidebar-create-task')).toHaveCount(0);
  await sidebar.getByTestId('sidebar-create-team').click();
  const sheet = page.getByTestId('create-team-sheet');
  await sheet.getByTestId('create-team-submit').click();
  await expect(sheet.getByTestId('create-team-name-error')).toHaveText('Tên nhóm không được để trống.');
  const name = uniqueName('Nhóm màn hình');
  await sheet.getByTestId('create-team-name').fill(name);
  await sheet.getByTestId('create-team-submit').click();
  await expect(page.getByTestId('team-title')).toContainText(name);
  sidebar = await showSidebar(page);
  await expect(sidebar.getByTestId('sidebar-create-task')).toBeVisible();
});

async function openCreateTeam(page: Page) {
  const sidebar = await showSidebar(page);
  await sidebar.getByTestId('sidebar-create-team').click();
  return page.getByTestId('create-team-sheet');
}

test('tạo nhóm: mọi dòng sai của Examples hiện lỗi dưới ô tên, không gửi request, gõ lại xoá lỗi', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/');
  const sheet = await openCreateTeam(page);
  await expect(sheet.getByLabel('Tên nhóm')).toHaveAttribute('placeholder', 'Ví dụ: Phòng Marketing');
  await expect(sheet.getByTestId('create-team-color-option')).toHaveCount(8);
  await expect(sheet.locator('[data-test="create-team-color-option"][aria-pressed="true"]')).toHaveAttribute('data-id', 'blue');
  const writes = watchWrites(page);
  const name = sheet.getByTestId('create-team-name');
  const rows: [string, string][] = [
    ['', 'Tên nhóm không được để trống.'],
    ['   ', 'Tên nhóm không được để trống.'],
    ['x'.repeat(61), 'Tên nhóm tối đa 60 ký tự.'],
    ['🌱'.repeat(61), 'Tên nhóm tối đa 60 ký tự.'],
  ];
  for (const [input, message] of rows) {
    await test.step(describeInput(input), async () => {
      await name.fill(input);
      await sheet.getByTestId('create-team-submit').click();
      await expect(sheet.getByTestId('create-team-name-error')).toHaveText(message);
      await expect(name).toBeFocused();
      await expect(sheet.getByTestId('create-team-color-error')).toHaveCount(0);
    });
  }
  await name.pressSequentially('a');
  await expect(sheet.getByTestId('create-team-name-error')).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('tạo nhóm: tên ở biên và màu đầu, cuối được nhận; bấm hai lần chỉ một request', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/');
  const writes = watchWrites(page);
  const rows = [
    { input: ' A ', stored: 'A', color: 'gray' },
    { input: '🌱'.repeat(60), stored: '🌱'.repeat(60), color: 'purple' },
  ];
  for (const { input, stored, color } of rows) {
    await test.step(`${describeInput(input)} ${color}`, async () => {
      writes.length = 0;
      const sheet = await openCreateTeam(page);
      await sheet.getByTestId('create-team-name').fill(input);
      await sheet.locator(`[data-test="create-team-color-option"][data-id="${color}"]`).click();
      const release = await holdRequests(page, '**/api/workspaces');
      await sheet.getByTestId('create-team-submit').dblclick();
      await expect(sheet.getByTestId('create-team-submit')).toHaveText('Đang tạo…');
      release();
      await expect(page.getByTestId('team-title')).toContainText(stored);
      await expect(sheet).toHaveCount(0);
      expect(writes).toEqual(['POST /api/workspaces']);
      const teams = (await (await page.request.get('/api/workspaces')).json()).items as { name: string; color: string }[];
      expect(teams).toContainEqual(expect.objectContaining({ name: stored, color }));
    });
  }
});
