import { expect, test } from '@playwright/test';
import { expectFitsViewport, signIn } from '../../../core/tests/hr-app';

test('U3 kanban pipeline: thêm ứng viên mới và mở chi tiết ứng viên', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  await page.goto('/#/pipeline');
  await expect(page.getByTestId('pipeline-title')).toHaveText('Theo dõi ứng viên');
  await expect(page.getByTestId('kanban-board')).toBeVisible();
  await expectFitsViewport(page);

  await page.getByTestId('pipeline-add-candidate').click();
  await expect(page.getByLabel('Họ và tên *')).toBeVisible();

  // Validate empty name
  await page.getByTestId('add-candidate-submit').click();
  await expect(page.getByText('Vui lòng nhập họ và tên.')).toBeVisible();

  const fullName = `Lê Hoàng Phúc ${Date.now().toString(36)}`;
  await page.getByLabel('Họ và tên *').fill(fullName);
  await page.getByRole('textbox', { name: 'Email' }).fill(`phuc.${Date.now()}@example.com`);
  await page.getByTestId('add-candidate-submit').click();

  await expect(page.getByText(fullName, { exact: true })).toBeVisible();
  await page.getByText(fullName, { exact: true }).click();
  await expect(page.getByTestId('candidate-title')).toHaveText(fullName);
});
