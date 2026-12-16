import { expect, test } from '@playwright/test';
import { expectFitsViewport, showSidebar, signIn } from '../../../core/tests/hr-app';

test('U1 nhân sự và phân quyền giao diện theo vai trò', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');

  // People (owner sees nav-people & employee rows)
  const sidebar = await showSidebar(page);
  await expect(sidebar.getByTestId('nav-people')).toBeVisible();
  await expect(sidebar.getByTestId('nav-settings')).toBeVisible();
  await sidebar.getByTestId('nav-people').click();
  await expect(page.getByTestId('people-title')).toHaveText('Nhân sự');
  await expect(page.getByTestId('employee-row').first()).toBeVisible();

  await page.getByTestId('people-add-button').click();
  await expect(page.getByRole('heading', { name: 'Thêm nhân sự' })).toBeVisible();
  await expectFitsViewport(page);

  // Interviewer role RBAC UI check
  await page.request.post('/api/auth/sign-out');
  await signIn(page, 'phongvan', 'demo123');
  await expect(page.getByTestId('dashboard-title')).toHaveText('Tổng quan');
  await expect(page.getByTestId('nav-people')).toHaveCount(0);
  await expect(page.getByTestId('nav-settings')).toHaveCount(0);
});
