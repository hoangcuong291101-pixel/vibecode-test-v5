import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, test: string, id: string | number) => page.locator(`[data-test="${test}"][data-id="${id}"]`);
const toast = (page: Page) => page.locator('.toast[data-front="true"]');

test('admin: filters with counts, pending first', async ({ page }) => {
  await signInAs(page, 'demo', '/leave');
  await expect(by(page, 'leave-leave-filter', 'pending')).toHaveText('Chờ duyệt · 2');
  await expect(page.getByTestId('leave-row')).toHaveCount(2);
  await expect(by(page, 'leave-row', 3)).toContainText('Phạm Thu Hà · 17/12 – 18/12 (2 ngày làm)');
  await by(page, 'leave-leave-filter', 'done').click();
  await expect(page.getByTestId('leave-row')).toHaveCount(3);
  await expect(page.getByTestId('leave-review')).toHaveCount(0);
  await by(page, 'leave-leave-filter', 'rejected').click();
  await expect(page.getByTestId('leave-empty')).toHaveText('Chưa có đơn.');
  await by(page, 'leave-leave-filter', 'all').click();
  await expect(page.getByTestId('leave-row')).toHaveCount(5);
});

test('U1 admin: review paid, then reject needs a reason', async ({ page }) => {
  await signInAs(page, 'demo', '/leave');
  await by(page, 'leave-review', 3).click();
  await expect(page.getByTestId('leave-review-left')).toHaveText('11 ngày');
  await expect(by(page, 'leave-review-decision', 'paid')).toBeChecked();
  await page.getByTestId('leave-review-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu quyết định.');
  await expect(by(page, 'leave-row', 3)).toHaveCount(0);
  await expect(by(page, 'leave-leave-filter', 'pending')).toHaveText('Chờ duyệt · 1');
  await by(page, 'leave-review', 4).click();
  await by(page, 'leave-review-decision', 'rejected').click();
  await page.getByTestId('leave-review-submit').click();
  await expect(page.getByTestId('leave-review-note-error')).toHaveText('Vui lòng nhập lý do từ chối.');
  await page.getByTestId('leave-review-note').fill('Cuối tuần thiếu người');
  await page.getByTestId('leave-review-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu quyết định.');
  await expect(page.getByTestId('leave-empty')).toHaveText('Không có đơn nào chờ duyệt.');
  await by(page, 'leave-leave-filter', 'rejected').click();
  await expect(by(page, 'leave-row', 4)).toContainText('Phản hồi: Cuối tuần thiếu người');
});

test('admin: paid over the allowance shows the server error on the decision', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=leave');
  await page.getByTestId('settings-paid-days').fill('2');
  await by(page, 'settings-submit', 'setLeave').click();
  await expect(toast(page)).toBeVisible();
  await page.goto('/#/leave');
  await by(page, 'leave-review', 3).click();
  await expect(by(page, 'leave-review-decision', 'unpaid')).toBeChecked();
  await by(page, 'leave-review-decision', 'paid').click();
  await page.getByTestId('leave-review-submit').click();
  await expect(page.getByTestId('leave-review-decision-error')).toHaveText('Không đủ ngày phép có lương (còn 1 ngày).');
});

test('U2 employee: totals, ask for leave with errors, cancel a pending one', async ({ page }) => {
  await signInAs(page, 'thuha', '/leave');
  await expect(by(page, 'leave-metric', 'leave-left')).toContainText('11/12 ngày');
  await expect(by(page, 'leave-metric', 'pending')).toContainText('1');
  await expect(by(page, 'leave-metric', 'used')).toContainText('1 ngày');
  await expect(page.getByTestId('leave-row')).toHaveCount(2);
  await page.getByTestId('leave-add').click();
  await expect(page.getByTestId('leave-request-title')).toHaveText('Xin nghỉ');
  await page.getByTestId('leave-request-submit').click();
  await expect(page.getByTestId('leave-request-reason-error')).toHaveText('Vui lòng nhập lý do nghỉ.');
  await page.getByTestId('leave-request-start').fill('2026-12-18');
  await page.getByTestId('leave-request-end').fill('2026-12-18');
  await page.getByTestId('leave-request-reason').fill('Khám bệnh');
  await page.getByTestId('leave-request-submit').click();
  await expect(page.getByTestId('leave-request-start-error')).toHaveText('Bạn đã có đơn nghỉ trùng những ngày này.');
  await page.getByTestId('leave-request-start').fill('2026-12-19');
  await page.getByTestId('leave-request-end').fill('2026-12-20');
  await page.getByTestId('leave-request-submit').click();
  await expect(page.getByTestId('leave-request-end-error')).toHaveText('Những ngày này bạn không có lịch làm.');
  await page.getByTestId('leave-request-start').fill('2026-12-21');
  await page.getByTestId('leave-request-end').fill('2026-12-21');
  await page.getByTestId('leave-request-submit').click();
  await expect(toast(page)).toHaveText('Đã gửi đơn xin nghỉ.');
  await expect(page.getByTestId('leave-row')).toHaveCount(3);
  await expect(by(page, 'leave-metric', 'pending')).toContainText('2');
  await by(page, 'leave-cancel', 3).click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Huỷ đơn xin nghỉ 17/12 – 18/12?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã huỷ đơn.');
  await expect(by(page, 'leave-row', 3).getByTestId('leave-status')).toHaveText('Đã huỷ');
  await expect(by(page, 'leave-cancel', 3)).toHaveCount(0);
});

test('employee with no requests sees the empty text', async ({ page }) => {
  await signInAs(page, 'lan', '/leave');
  await expect(page.getByTestId('leave-empty')).toHaveText('Bạn chưa gửi đơn nào.');
  await expect(by(page, 'leave-metric', 'leave-left')).toContainText('12/12 ngày');
});
