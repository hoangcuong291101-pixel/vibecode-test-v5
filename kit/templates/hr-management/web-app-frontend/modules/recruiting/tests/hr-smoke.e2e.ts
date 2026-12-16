import { expect, test } from '@playwright/test';
import { expectFitsViewport, signIn } from '../../../core/tests/hr-app';

test('điều hướng đầy đủ các màn hình HR và trang tuyển dụng công khai', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  await expect(page.getByTestId('dashboard-title')).toHaveText('Tổng quan');
  await expectFitsViewport(page);

  await page.goto('/#/jobs');
  await expect(page.getByTestId('jobs-title')).toHaveText('Tin tuyển dụng');
  await expectFitsViewport(page);

  await page.goto('/#/pipeline');
  await expect(page.getByTestId('pipeline-title')).toHaveText('Theo dõi ứng viên');
  await expect(page.getByTestId('kanban-board')).toBeVisible();

  await page.goto('/#/interviews');
  await expect(page.getByTestId('interviews-title')).toHaveText('Lịch phỏng vấn');

  await page.goto('/#/people');
  await expect(page.getByTestId('people-title')).toHaveText('Nhân sự');

  await page.goto('/#/settings');
  await expect(page.getByTestId('settings-title')).toHaveText('Cài đặt');

  await page.goto('/#/careers/hoa-sen');
  await expect(page.getByTestId('careers-title')).toContainText('Công ty TNHH Hoa Sen');
  await expectFitsViewport(page);
});
