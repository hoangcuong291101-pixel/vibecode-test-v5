import { expect, test } from '@playwright/test';
import { signIn } from '../../../core/tests/hr-app';

test('wiring: trang tuyển dụng công khai nối sang bảng kanban và chi tiết ứng viên', async ({ page }) => {
  await page.goto('/#/careers/hoa-sen');
  await expect(page.getByTestId('careers-title')).toContainText('Hoa Sen');
  await page.getByRole('button', { name: 'Xem và ứng tuyển' }).first().click();
  await expect(page.getByRole('heading', { name: 'Ứng tuyển vị trí này' })).toBeVisible();

  await signIn(page, 'demo', 'demo123');
  await page.goto('/#/pipeline');
  await expect(page.getByTestId('pipeline-title')).toHaveText('Theo dõi ứng viên');
  await expect(page.getByTestId('kanban-board')).toBeVisible();
  await page.locator('[data-test^="kanban-card-"]').first().click();
  await expect(page.getByTestId('candidate-title')).toBeVisible();
});
