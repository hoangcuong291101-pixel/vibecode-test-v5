import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, test: string, id: string | number) => page.locator(`[data-test="${test}"][data-id="${id}"]`);
const toast = (page: Page) => page.locator('.toast[data-front="true"]');
const panel = (page: Page) => page.getByTestId('schedule-day-panel');
const pick = (page: Page, date: string) => by(page, 'schedule-select-day', date).click();

test('U1 office schedule: month by default on today, day card, week view and navigation', async ({ page, isMobile }) => {
  await signInAs(page, 'demo', '/schedule');
  await expect(by(page, 'schedule-type-tab', 'fixed')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('schedule-range')).toHaveText('Tháng 12/2026');
  await expect(page.getByTestId('schedule-day-title')).toHaveText('09/12/2026');
  await expect(panel(page).getByTestId('schedule-person')).toHaveCount(3);
  await expect(by(page, 'schedule-person', 5)).toContainText("Trễ 12'");
  await pick(page, '2026-12-11');
  await expect(by(page, 'schedule-person', 2)).toContainText('Có lương');
  await pick(page, '2026-12-17');
  await expect(page.getByTestId('schedule-pending-leave')).toHaveText('Chờ duyệt');
  await by(page, 'schedule-schedule-view', 'week').click();
  await expect(page.getByTestId('schedule-range')).toHaveText('14/12 – 20/12/2026');
  await expect(page.getByTestId(isMobile ? 'schedule-select-day' : 'schedule-week-day')).toHaveCount(7);
  await by(page, 'schedule-schedule-step', '1').click();
  await expect(page.getByTestId('schedule-range')).toHaveText('21/12 – 27/12/2026');
  await page.getByTestId('schedule-today').click();
  await expect(page.getByTestId('schedule-range')).toHaveText('07/12 – 13/12/2026');
  await expect(page.getByTestId('schedule-day-title')).toHaveText('09/12/2026');
});

test('own hours of one office day: edit on the card, error, back to default; past and holiday days are read-only', async ({ page }) => {
  await signInAs(page, 'demo', '/schedule?type=fixed');
  await pick(page, '2026-12-08');
  await expect(page.getByTestId('schedule-hours-edit')).toHaveCount(0);
  await pick(page, '2026-12-24');
  await expect(page.getByTestId('schedule-hours')).toContainText('Ngày thành lập quán');
  await expect(page.getByTestId('schedule-hours-edit')).toHaveCount(0);
  await pick(page, '2026-12-10');
  await page.getByTestId('schedule-hours-edit').click();
  await page.getByTestId('schedule-start').fill('16:00');
  await page.getByTestId('schedule-end').fill('09:00');
  await page.getByTestId('schedule-submit').click();
  await expect(page.getByTestId('schedule-end-error')).toHaveText('Giờ kết thúc phải sau giờ bắt đầu.');
  await page.getByTestId('schedule-start').fill('09:00');
  await page.getByTestId('schedule-end').fill('16:00');
  await page.getByTestId('schedule-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ làm ngày 10/12.');
  await expect(page.getByTestId('schedule-hours')).toContainText('09:00 – 16:00');
  await expect(page.getByTestId('schedule-hours')).toContainText('Giờ riêng ngày này');
  await page.getByTestId('schedule-hours-edit').click();
  await page.getByTestId('schedule-hours-reset').click();
  await expect(toast(page)).toHaveText('Đã dùng lại giờ mặc định.');
  await expect(page.getByTestId('schedule-hours')).toContainText('08:00 – 17:00');
});

test('shift day: add and remove people on the card, pick first, clocked-in people stay', async ({ page }) => {
  await signInAs(page, 'demo', '/schedule?type=shift');
  await expect(by(page, 'schedule-type-tab', 'shift')).toHaveAttribute('aria-current', 'page');
  await expect(by(page, 'schedule-shift', 1)).toContainText('2 người');
  await page.getByTestId('schedule-roster-edit').click();
  await by(page, 'schedule-roster-remove', '3:2026-12-09:1').click();
  await expect(toast(page)).toHaveText('Không bỏ được: người này đã chấm công ngày này.');
  await pick(page, '2026-12-10');
  await page.getByTestId('schedule-roster-edit').click();
  await by(page, 'schedule-roster-add', '2026-12-10:2').click();
  await expect(toast(page)).toHaveText('Chọn một nhân viên để thêm.');
  await by(page, 'schedule-roster-pick', 2).selectOption({ label: 'Đỗ Quang Huy' });
  await by(page, 'schedule-roster-add', '2026-12-10:2').click();
  await expect(toast(page)).toHaveText('Đã thêm Huy vào ca.');
  await expect(by(page, 'schedule-shift', 2)).toContainText('2 người');
  await by(page, 'schedule-roster-remove', '4:2026-12-10:3').click();
  await expect(toast(page)).toHaveText('Đã bỏ An khỏi ca ngày 10/12.');
  await expect(by(page, 'schedule-shift', 3)).toContainText('0 người');
  await page.getByTestId('schedule-roster-edit').click();
  await expect(by(page, 'schedule-shift', 2).getByTestId('schedule-person')).toHaveCount(2);
});

test('U2 shift worker with the right: own calendar, edit own place from tomorrow, ask for leave from a day', async ({ page }) => {
  await signInAs(page, 'lan', '/schedule');
  await expect(page.getByTestId('schedule-type-tab')).toHaveCount(0);
  await expect(page.getByTestId('schedule-mine')).toHaveText('Ca sáng 07:00–12:00');
  await expect(page.getByTestId('schedule-roster-edit')).toHaveCount(0);
  await page.getByTestId('schedule-leave-add').click();
  await expect(page.getByTestId('leave-request-title')).toHaveText('Xin nghỉ');
  await expect(page.getByTestId('leave-request-start')).toHaveValue('2026-12-09');
  await page.getByTestId('leave-request-cancel').click();
  await pick(page, '2026-12-12');
  await page.getByTestId('schedule-roster-edit').click();
  await expect(page.getByTestId('schedule-roster-remove')).toHaveCount(1);
  await by(page, 'schedule-roster-remove', '3:2026-12-12:2').click();
  await expect(toast(page)).toHaveText('Đã bỏ Lan khỏi ca ngày 12/12.');
  await by(page, 'schedule-roster-pick', 4).selectOption({ label: 'Nguyễn Thị Lan' });
  await by(page, 'schedule-roster-add', '2026-12-12:4').click();
  await expect(toast(page)).toHaveText('Đã thêm Lan vào ca.');
  await page.getByTestId('schedule-roster-edit').click();
  await expect(page.getByTestId('schedule-mine')).toHaveText('Ca tối 17:00–22:00');
});

test('office worker: approved leave and holiday on the calendar, no leave button on a day already off', async ({ page }) => {
  await signInAs(page, 'minh', '/schedule');
  await pick(page, '2026-12-11');
  await expect(page.getByTestId('schedule-mine')).toHaveText('Nghỉ có lương');
  await expect(panel(page)).toContainText('Việc gia đình');
  await expect(page.getByTestId('schedule-leave-add')).toHaveCount(0);
  await pick(page, '2026-12-24');
  await expect(page.getByTestId('schedule-mine')).toHaveText('Ngày thành lập quán');
  await expect(page.getByTestId('schedule-hours-edit')).toHaveCount(0);
});

test('shift worker without self-edit permission hides roster edit, and tab switching works when one type is disabled', async ({ page }) => {
  await signInAs(page, 'huy', '/schedule');
  await pick(page, '2026-12-12');
  await expect(page.getByTestId('schedule-roster-edit')).toHaveCount(0);

  // Admin disables shift type after closing Lan's open entry, then visits /schedule
  await page.request.post('/api/test/reset');
  expect((await page.request.post('/api/auth/sign-in', { data: { username: 'demo', password: 'demo123' } })).ok()).toBe(true);
  await page.goto('/#/schedule');
  await page.reload();
  await expect(page.getByTestId('page-title')).toBeVisible();
  await by(page, 'schedule-type-tab', 'shift').click();
  await expect(by(page, 'schedule-type-tab', 'shift')).toHaveAttribute('aria-current', 'page');
  await by(page, 'schedule-type-tab', 'fixed').click();
  await expect(by(page, 'schedule-type-tab', 'fixed')).toHaveAttribute('aria-current', 'page');

  expect((await page.request.post('/api/clock/out', { data: { employeeId: 3 } })).ok()).toBe(true);
  expect((await page.request.patch('/api/settings/types', { data: { types: ['fixed'] } })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByTestId('schedule-type-tab')).toHaveCount(0);
  await expect(panel(page).getByTestId('schedule-person')).toHaveCount(3);
});
