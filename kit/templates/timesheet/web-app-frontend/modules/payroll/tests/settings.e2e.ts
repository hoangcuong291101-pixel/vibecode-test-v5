import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, test: string, id: string | number) => page.locator(`[data-test="${test}"][data-id="${id}"]`);
// Sonner puts the newest toast in front.
const toast = (page: Page) => page.locator('.toast[data-front="true"]');

test('U3 sub-menu: 4 groups, 11 items, opens Hành chính by default', async ({ page }) => {
  await signInAs(page, 'demo', '/settings');
  await expect(page.getByTestId('page-title')).toHaveText('Cài đặt');
  await expect(page.getByTestId('settings-link-settings')).toHaveCount(11);
  await expect(by(page, 'settings-link-settings', 'fixed')).toHaveAttribute('aria-current', 'page');
  await by(page, 'settings-link-settings', 'late').click();
  await expect(page).toHaveURL(/group=late$/);
  await expect(by(page, 'settings-link-settings', 'late')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('settings-grace')).toHaveValue('5');
});

test('office hours, pay default and own day hours', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=fixed');
  for (const day of [0, 1, 2, 3, 4]) await by(page, 'settings-days', day).uncheck({ force: true });
  await page.getByTestId('settings-end').fill('07:00');
  await by(page, 'settings-submit', 'setFixed').click();
  await expect(page.getByTestId('settings-days-error')).toHaveText('Chọn ít nhất một ngày làm.');
  await expect(page.getByTestId('settings-end-error')).toHaveText('Giờ ra phải sau giờ vào.');
  for (const day of [0, 1, 2, 3, 4, 5]) await by(page, 'settings-days', day).check({ force: true });
  await expect(page.getByTestId('settings-days-error')).toBeEmpty();
  await page.getByTestId('settings-end').fill('17:30');
  await by(page, 'settings-submit', 'setFixed').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ làm, áp dụng từ hôm nay.');
  await expect(by(page, 'settings-days', 5)).toBeChecked();
  await expect(page.getByTestId('settings-end')).toHaveValue('17:30');

  await page.getByTestId('settings-amount').fill('0');
  await by(page, 'settings-submit', 'typeDefault-fixed').click();
  await expect(page.getByTestId('settings-amount-error')).toHaveText('Mức lương phải lớn hơn 0.');
  await page.getByTestId('settings-amount').fill('9000000');
  await expect(page.getByTestId('settings-amount')).toHaveValue('9.000.000');
  await by(page, 'settings-submit', 'typeDefault-fixed').click();
  await expect(toast(page)).toHaveText('Đã lưu lương mặc định.');

  await by(page, 'settings-day-hours-remove', '2026-12-31').click();
  await expect(toast(page)).toHaveText('Đã bỏ giờ riêng.');
  await expect(page.getByText('Chưa có ngày nào đặt giờ riêng.')).toBeVisible();
});

test('late and overtime: bounds, decimal comma, values kept after reload', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=late');
  await page.getByTestId('settings-grace').fill('121');
  await by(page, 'settings-submit', 'setLate').click();
  await expect(page.getByTestId('settings-grace-error')).toHaveText('Nhập số phút từ 0 đến 120.');
  await expect(page.getByTestId('settings-grace')).toBeFocused();
  await page.getByTestId('settings-grace').fill('10');
  await by(page, 'settings-submit', 'setLate').click();
  await expect(toast(page)).toHaveText('Đã lưu cài đặt.');
  await page.reload();
  await expect(page.getByTestId('settings-grace')).toHaveValue('10');

  await by(page, 'settings-link-settings', 'overtime').click();
  await page.getByTestId('settings-weekday').fill('0,5');
  await by(page, 'settings-submit', 'setOvertime').click();
  await expect(page.getByTestId('settings-weekday-error')).toHaveText('Nhập hệ số từ 1 đến 10.');
  await page.getByTestId('settings-weekday').fill('1,75');
  await by(page, 'settings-submit', 'setOvertime').click();
  await expect(toast(page)).toHaveText('Đã lưu cài đặt.');
  await by(page, 'settings-link-settings', 'pay').click();
  await expect(by(page, 'settings-link-settings', 'overtime').last()).toContainText('× 1,75 lương giờ');
});

test('schedule types: at least one, confirm before stopping people, blocked while clocked in', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=types');
  await by(page, 'settings-types', 'fixed').uncheck({ force: true });
  await by(page, 'settings-types', 'shift').uncheck({ force: true });
  await by(page, 'settings-submit', 'scheduleTypes').click();
  await expect(page.getByTestId('settings-types-error')).toHaveText('Chọn ít nhất một loại lịch.');
  await by(page, 'settings-types', 'fixed').check({ force: true });
  await by(page, 'settings-submit', 'scheduleTypes').click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Tắt loại lịch?');
  await expect(page.getByTestId('confirm-dialog')).toContainText('4 nhân viên sẽ ngừng hoạt động.');
  await page.getByTestId('confirm-dlg-cancel').click();
  await by(page, 'settings-submit', 'scheduleTypes').click();
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(page.getByTestId('settings-types-error')).toHaveText('Bổ sung giờ ra cho nhân viên thuộc loại sắp tắt.');
});

test('shift templates, weekly pattern and "edit own shifts"', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=shift');
  await page.locator('[data-test="settings-template-edit"]:not([data-id])').click();
  await expect(page.getByTestId('template-title')).toHaveText('Thêm ca mẫu');
  await page.getByTestId('template-submit').click();
  await expect(page.getByTestId('template-name-error')).toHaveText('Vui lòng nhập tên ca.');
  await page.getByTestId('template-name').fill('Ca gãy');
  await page.getByTestId('template-start').fill('10:00');
  await page.getByTestId('template-end').fill('14:00');
  await by(page, 'template-tint', 'teal').check({ force: true });
  await page.getByTestId('template-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu ca mẫu.');
  await expect(page.locator('[data-test="settings-template-edit"][data-id]')).toHaveCount(5);

  await by(page, 'settings-standing-edit', 3).click();
  await expect(page.getByTestId('standing-title')).toHaveText('Mẫu tuần theo ca');
  await page.getByTestId('standing-day-0').selectOption({ label: 'Ca chiều 12:00–17:00' });
  await page.getByTestId('standing-date').fill('2026-12-01');
  await page.getByTestId('standing-submit').click();
  await expect(page.getByTestId('standing-date-error')).toHaveText('Chọn ngày áp dụng từ hôm nay trong kỳ đang mở.');
  await page.getByTestId('standing-date').fill('2026-12-09');
  await page.getByTestId('standing-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu mẫu tuần.');
  await expect(by(page, 'settings-row', 3).locator('.mini').first()).toHaveText('chiều');

  await by(page, 'settings-own-shift', 6).click({ force: true });
  await expect(toast(page)).toHaveText('Đã cho Đỗ Quang Huy tự sửa ca.');
  await expect(by(page, 'settings-own-shift', 6)).toBeChecked();
});

test('holidays: overlap refused, add, delete with confirm', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=holidays');
  await expect(page.getByTestId('settings-row')).toHaveCount(3);
  await page.locator('[data-test="settings-holiday-edit"]:not([data-id])').click();
  await page.getByTestId('holiday-name').fill('Nghỉ bù');
  await page.getByTestId('holiday-start').fill('2027-02-10');
  await page.getByTestId('holiday-end').fill('2027-02-12');
  await page.getByTestId('holiday-submit').click();
  await expect(page.getByTestId('holiday-end-error')).toHaveText('Trùng với một ngày lễ khác.');
  await page.getByTestId('holiday-start').fill('2027-04-16');
  await page.getByTestId('holiday-end').fill('2027-04-16');
  await page.getByTestId('holiday-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu ngày lễ.');
  await expect(page.getByTestId('settings-row')).toHaveCount(4);
  await by(page, 'settings-holiday-delete', 2).click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Xoá ngày lễ Tết Dương lịch?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã xoá ngày lễ.');
  await expect(page.getByTestId('settings-row')).toHaveCount(3);
});

test('pay rules: preview, bounds, add, stop from today', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=pay');
  await expect(page.getByTestId('settings-row')).toHaveCount(3);
  await page.locator('[data-test="settings-rule-edit"]:not([data-id])').click();
  await page.getByTestId('rule-name').fill('Thưởng chuyên cần');
  await page.getByTestId('rule-unit').selectOption('percent');
  await page.getByTestId('rule-value').fill('0');
  await page.getByTestId('rule-submit').click();
  await expect(page.getByTestId('rule-value-error')).toHaveText('Nhập phần trăm lớn hơn 0 và tối đa 100.');
  await page.getByTestId('rule-unit').selectOption('money');
  await page.getByTestId('rule-value').fill('200000');
  await page.getByTestId('rule-employee').selectOption({ label: 'Nguyễn Thị Lan' });
  await expect(page.getByTestId('rule-preview')).toHaveText('Thưởng chuyên cần · +200.000 đ/tháng · Nguyễn Thị Lan');
  await page.getByTestId('rule-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu khoản lương.');
  await expect(page.getByTestId('settings-row')).toHaveCount(4);
  await by(page, 'settings-rule-delete', 1).click();
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã ngừng áp dụng khoản lương.');
  await expect(page.getByTestId('settings-row')).toHaveCount(3);
});

test('period: bounds and the preview of the current period', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=period');
  await expect(page.getByTestId('settings-period-preview')).toContainText('Tháng 12/2026 · 01/12/2026 – 31/12/2026');
  await page.getByTestId('settings-start-day').fill('29');
  await by(page, 'settings-submit', 'setPeriod').click();
  await expect(page.getByTestId('settings-start-day-error')).toHaveText('Nhập ngày từ 1 đến 28.');
  await page.getByTestId('settings-start-day').fill('26');
  await by(page, 'settings-submit', 'setPeriod').click();
  await expect(toast(page)).toHaveText('Đã lưu kỳ công. Mốc mới áp dụng cho các kỳ chưa chốt.');
  await expect(page.getByTestId('settings-period-preview')).toContainText('Kỳ 12/2026 · 26/11/2026 – 25/12/2026');
});

test('notifications: turn one kind off', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=notify');
  await page.getByTestId('settings-clock').uncheck({ force: true });
  await by(page, 'settings-submit', 'setNotify').click();
  await expect(toast(page)).toHaveText('Đã lưu cài đặt.');
  await page.reload();
  await expect(page.getByTestId('settings-clock')).not.toBeChecked();
});

test('edit existing template, holiday, rule; disable schedule type; persist advance and leave settings', async ({ page }) => {
  await signInAs(page, 'demo', '/settings?group=shift');
  await by(page, 'settings-template-edit', 1).click();
  await page.getByTestId('template-name').fill('Ca sáng mới');
  await page.getByTestId('template-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu ca mẫu.');

  await by(page, 'settings-link-settings', 'holidays').click();
  await by(page, 'settings-holiday-edit', 1).click();
  await page.getByTestId('holiday-name').fill('Kỷ niệm thành lập');
  await page.getByTestId('holiday-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu ngày lễ.');
  await expect(by(page, 'settings-row', 1)).toContainText('Kỷ niệm thành lập');

  await by(page, 'settings-link-settings', 'pay').click();
  await by(page, 'settings-rule-edit', 1).click();
  await page.getByTestId('rule-value').fill('150000');
  await page.getByTestId('rule-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu khoản lương.');

  // Save advance and leave settings and verify persistence after reload
  await by(page, 'settings-link-settings', 'advance').first().click();
  await page.getByTestId('settings-percent').fill('40');
  await page.getByTestId('settings-per-period').fill('3');
  await by(page, 'settings-submit', 'setAdvance').click();
  await expect(toast(page)).toHaveText('Đã lưu cài đặt.');
  await page.reload();
  await expect(page.getByTestId('settings-percent')).toHaveValue('40');
  await expect(page.getByTestId('settings-per-period')).toHaveValue('3');

  await by(page, 'settings-link-settings', 'leave').click();
  await page.getByTestId('settings-paid-days').fill('15');
  await by(page, 'settings-submit', 'setLeave').click();
  await expect(toast(page)).toHaveText('Đã lưu cài đặt.');
  await page.reload();
  await expect(page.getByTestId('settings-paid-days')).toHaveValue('15');

  // Successfully disable shift schedule type after closing Lan's open entry
  expect((await page.request.post('/api/clock/out', { data: { employeeId: 3 } })).ok()).toBe(true);
  await by(page, 'settings-link-settings', 'types').click();
  await by(page, 'settings-types', 'shift').uncheck({ force: true });
  await by(page, 'settings-submit', 'scheduleTypes').click();
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã lưu loại lịch.');
  await expect(by(page, 'settings-types', 'shift')).not.toBeChecked();
});
