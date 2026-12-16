import { expect, test } from '@playwright/test';
import { expectFitsViewport, signIn } from '../../../core/tests/hr-app';

test('U1 tạo và đăng tin tuyển dụng mới từ #/jobs/new', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  await page.goto('/#/jobs');
  await expect(page.getByTestId('jobs-title')).toHaveText('Tin tuyển dụng');
  await expect(page.getByTestId('job-row').first()).toBeVisible();

  await page.getByTestId('jobs-create-button').click();
  await expect(page.getByLabel('Vị trí *')).toBeVisible();

  // Validate empty title
  await page.getByTestId('job-form-publish').click();
  await expect(page.getByText('Vui lòng nhập tên vị trí.')).toBeVisible();

  const title = `Kỹ sư QA ${Date.now().toString(36)}`;
  await page.getByLabel('Vị trí *').fill(title);
  await page.getByLabel('Địa điểm làm việc *').fill('TP.HCM');
  await page.locator('textarea').first().fill('Kiểm thử tự động Playwright và API.');
  await page.getByTestId('job-form-publish').click();

  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expectFitsViewport(page);
});

test('U2 trang tuyển dụng công khai hiển thị tin mở và nộp hồ sơ thành công', async ({ page }) => {
  await page.goto('/#/careers/hoa-sen');
  await expect(page.getByTestId('careers-title')).toContainText('Công ty TNHH Hoa Sen');
  await expectFitsViewport(page);

  await page.getByRole('button', { name: 'Xem và ứng tuyển' }).first().click();
  await expect(page.getByRole('heading', { name: 'Ứng tuyển vị trí này' })).toBeVisible();

  await page.getByLabel('Họ và tên *').fill('Nguyễn Minh Châu');
  await page.getByLabel('Email *').fill(`chau.${Date.now()}@example.com`);
  await page.getByLabel('Số điện thoại *').fill('0901234567');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'cv-chau.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
  });
  await page.locator('input[type="checkbox"]').check();
  await page.getByTestId('public-apply-submit').click();

  await expect(page.getByText('Đã nhận hồ sơ của bạn')).toBeVisible();
});
