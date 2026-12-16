import { expect, test } from '@playwright/test';
import { expectFitsViewport, newAccount, signIn } from '../../../core/tests/hr-app';

test('tạo doanh nghiệp mới sau đăng ký và kiểm tra validate trống', async ({ page }) => {
  await newAccount(page, 'Chủ mới');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tạo doanh nghiệp của bạn' })).toBeVisible();
  await expectFitsViewport(page);

  await page.getByTestId('start-workspace-submit').click();
  await expect(page.getByText('Vui lòng nhập tên doanh nghiệp.')).toBeVisible();

  await page.getByLabel('Tên doanh nghiệp *').fill('Công ty Minh Tâm');
  await page.getByTestId('start-workspace-submit').click();
  await expect(page.getByTestId('dashboard-title')).toHaveText('Tổng quan');
  await expect(page.getByTestId('workspace-switcher')).toContainText('Công ty Minh Tâm');
});

test('U1 tạo mã mời ở Cài đặt và người dùng mới tham gia qua #/join', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  const inviteRes = await page.request.post('/api/workspace/invite-codes', {
    headers: { 'X-Workspace-Id': '1' },
    data: { role: 'recruiter' },
  });
  expect(inviteRes.status()).toBe(201);
  const { code } = (await inviteRes.json()) as { code: string };

  await newAccount(page, 'Thành viên mới');
  await page.goto(`/#/join/${code}`);
  await expect(page.getByRole('heading', { name: 'Lời mời tham gia' })).toBeVisible();
  await expect(page.getByText('Công ty TNHH Hoa Sen')).toBeVisible();
  await page.getByRole('button', { name: 'Tham gia' }).click();
  await expect(page.getByTestId('dashboard-title')).toHaveText('Tổng quan');
});

test('cài đặt doanh nghiệp: xem các tab và thêm phòng ban mới', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  await page.goto('/#/settings');
  await expect(page.getByTestId('settings-title')).toHaveText('Cài đặt');
  await expectFitsViewport(page);

  await page.goto('/#/settings/departments');
  const deptInput = page.getByPlaceholder('Tên phòng ban mới...');
  await expect(deptInput).toBeVisible();
  const deptName = `Phòng E2E ${Date.now().toString(36)}`;
  await deptInput.fill(deptName);
  await expect(deptInput).toHaveValue(deptName);
  await page.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(page.getByText(deptName)).toBeVisible();
});
