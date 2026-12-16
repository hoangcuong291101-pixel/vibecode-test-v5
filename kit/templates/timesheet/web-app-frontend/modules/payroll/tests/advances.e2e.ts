import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, testId: string, id: string | number) => page.locator(`[data-test="${testId}"][data-id="${id}"]`);
const toast = (page: Page) => page.locator('.toast[data-front="true"]');
async function switchTo(page: Page, username: string, path: string) {
  const response = await page.request.post('/api/auth/sign-in', { data: { username, password: 'demo123' } });
  expect(response.ok()).toBe(true);
  await page.goto('/#' + path);
  await page.reload();
  await expect(page.getByTestId('page-title')).toBeVisible();
}

test('admin: KPIs, filter counts, empty state and settings link', async ({ page }) => {
  await signInAs(page, 'demo', '/advances');
  await expect(by(page, 'advances-metric', 'pending')).toContainText('1 đơn');
  await expect(by(page, 'advances-metric', 'pending')).toContainText('1.000.000 đ');
  await expect(by(page, 'advances-metric', 'approved')).toContainText('500.000 đ');
  await expect(by(page, 'advances-metric', 'limit')).toContainText('50% · 2 lần/kỳ');

  await expect(by(page, 'advances-advance-filter', 'pending')).toHaveText('Chờ duyệt · 1');
  await expect(by(page, 'advances-advance-filter', 'approved')).toHaveText('Đã duyệt · 1');
  await expect(by(page, 'advances-advance-filter', 'other')).toHaveText('Từ chối, huỷ · 0');
  await expect(page.getByTestId('advances-row')).toHaveCount(1);
  await expect(by(page, 'advances-row', 2)).toContainText('Đỗ Quang Huy · 1.000.000 đ');

  await by(page, 'advances-advance-filter', 'approved').click();
  await expect(page.getByTestId('advances-row')).toHaveCount(1);
  await expect(by(page, 'advances-row', 1)).toContainText('trừ vào tháng 12/2026');

  await by(page, 'advances-advance-filter', 'other').click();
  await expect(page.getByTestId('advances-empty')).toHaveText('Không có đơn nào.');

  await by(page, 'advances-advance-filter', 'all').click();
  await expect(page.getByTestId('advances-row')).toHaveCount(2);
  await expect(page.getByTestId('advances-link-settings')).toHaveAttribute('href', '#/settings?group=advance');
});

test('admin: approve pending request and reject with required note', async ({ page }) => {
  // Employee submits a second pending request so we can test both approve and reject.
  await signInAs(page, 'minh', '/advances');
  await page.getByTestId('advances-add').click();
  await page.getByTestId('advance-request-amount').fill('300000');
  await page.getByTestId('advance-request-reason').fill('Đóng tiền trọ');
  await page.getByTestId('advance-request-submit').click();
  await expect(toast(page)).toHaveText('Đã gửi đơn ứng lương.');

  await switchTo(page, 'demo', '/advances');
  await expect(by(page, 'advances-advance-filter', 'pending')).toHaveText('Chờ duyệt · 2');

  await by(page, 'advances-approve', 2).click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Duyệt ứng 1.000.000 đ cho Đỗ Quang Huy?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã duyệt ứng lương.');
  await expect(by(page, 'advances-advance-filter', 'pending')).toHaveText('Chờ duyệt · 1');

  await by(page, 'advances-reject', 3).click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Từ chối ứng 300.000 đ?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(page.getByTestId('confirm-textarea-error')).toHaveText('Vui lòng nhập lý do từ chối.');
  await page.getByTestId('confirm-textarea').fill('Chưa đủ ngày công');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã từ chối.');
  await expect(page.getByTestId('advances-empty')).toHaveText('Không có đơn nào.');

  await by(page, 'advances-advance-filter', 'other').click();
  await expect(by(page, 'advances-row', 3)).toContainText('Phản hồi: Chưa đủ ngày công');
});

test('U2 employee: KPIs, validation (empty, over limit, clear on type), request and cancel', async ({ page }) => {
  await signInAs(page, 'minh', '/advances');
  await expect(page.getByTestId('advances-empty')).toHaveText('Bạn chưa xin ứng lần nào.');
  await expect(by(page, 'advances-metric', 'count')).toContainText('2/2');
  await expect(by(page, 'advances-metric', 'earned')).toContainText('Tính đến hết 08/12');

  await page.getByTestId('advances-add').click();
  await expect(page.getByTestId('advance-request-title')).toHaveText('Xin ứng lương');
  await page.getByTestId('advance-request-submit').click();
  await expect(page.getByTestId('advance-request-amount-error')).toHaveText('Vui lòng nhập số tiền.');
  await expect(page.getByTestId('advance-request-reason-error')).toHaveText('Vui lòng nhập lý do.');

  await page.getByTestId('advance-request-amount').fill('99000000');
  await expect(page.getByTestId('advance-request-amount-error')).toHaveText('');
  await page.getByTestId('advance-request-reason').fill('Mua xe');
  await expect(page.getByTestId('advance-request-reason-error')).toHaveText('');
  await page.getByTestId('advance-request-submit').click();
  await expect(page.getByTestId('advance-request-amount-error')).toContainText('Vượt hạn mức, tối đa');

  await page.getByTestId('advance-request-amount').fill('200000');
  await page.getByTestId('advance-request-submit').click();
  await expect(toast(page)).toHaveText('Đã gửi đơn ứng lương.');
  await expect(page.getByTestId('advances-row')).toHaveCount(1);
  await expect(by(page, 'advances-metric', 'count')).toContainText('1/2');

  await by(page, 'advances-cancel', 3).click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Huỷ đơn ứng 200.000 đ?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã huỷ đơn.');
  await expect(by(page, 'advances-row', 3).getByTestId('advances-status')).toHaveText('Đã huỷ');
  await expect(by(page, 'advances-cancel', 3)).toHaveCount(0);
  await expect(by(page, 'advances-metric', 'count')).toContainText('2/2');
});

test('employee: disabled advance feature shows warning and hides request button', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=advance');
  await page.getByTestId('settings-enabled').uncheck();
  await by(page, 'settings-submit', 'setAdvance').click();
  await expect(toast(page)).toBeVisible();

  await switchTo(page, 'lan', '/advances');
  await expect(page.getByTestId('advances-disabled-hint')).toHaveText('Quán chưa bật ứng lương.');
  await expect(page.getByTestId('advances-add')).toHaveCount(0);
  await expect(page.getByTestId('advances-row')).toHaveCount(1);
});

test('mobile 390px: no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await switchTo(page, 'demo', '/advances');
  await expect(by(page, 'advances-row', 2)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
