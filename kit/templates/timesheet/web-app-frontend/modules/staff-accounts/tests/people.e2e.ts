import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const row = (page: Page, id: number) => page.locator(`[data-test="people-row"][data-id="${id}"]`);
const type = (page: Page, key: string) => page.locator(`[data-test="people-people-type"][data-id="${key}"]`);

test('U1 list with type filter, rate, account and status', async ({ page }) => {
  await signInAs(page, 'demo', '/people');
  await expect(page.getByTestId('page-title')).toHaveText('Nhân viên');
  await expect(page.getByTestId('people-row')).toHaveCount(7);
  await expect(type(page, 'all')).toHaveText('Tất cả · 7');
  await expect(row(page, 2)).toContainText('Trần Văn Minh');
  await expect(row(page, 2)).toContainText('12.000.000 đ/tháng');
  await expect(row(page, 2)).toContainText('minh');
  await expect(row(page, 8)).toContainText('Chưa cấp');
  await expect(row(page, 3)).toContainText('30.000 đ/giờ');
  await expect(row(page, 3)).toContainText('Đang làm');
  await type(page, 'fixed').click();
  await expect(type(page, 'fixed')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('people-row')).toHaveCount(3);
  await type(page, 'shift').click();
  await expect(page.getByTestId('people-row')).toHaveCount(4);
});

test('U2 add a profile: defaults by type, field errors, account in the same save', async ({ page }) => {
  await signInAs(page, 'demo', '/people');
  await page.getByTestId('people-employee-add').click();
  await expect(page.getByTestId('employee-title')).toHaveText('Thêm nhân viên');
  await expect(page.getByTestId('employee-schedule-type')).toHaveValue('fixed');
  await expect(page.getByTestId('employee-pay-kind')).toHaveValue('monthly');
  await expect(page.getByTestId('employee-pay-rate')).toHaveValue('8.000.000');
  await expect(page.getByTestId('employee-fixed-summary')).toHaveText('Lịch kế thừa · T2, T3, T4, T5, T6 · 08:00–17:00');
  await expect(page.getByTestId('employee-pattern0')).toBeHidden();
  await page.getByTestId('employee-schedule-type').selectOption('shift');
  await expect(page.getByTestId('employee-pay-kind')).toHaveValue('hourly');
  await expect(page.getByTestId('employee-pay-rate')).toHaveValue('28.000');
  await expect(page.getByTestId('employee-can-edit-own-shifts')).toBeVisible();
  await page.getByTestId('employee-week').locator('summary').click();
  await page.getByTestId('employee-pattern0').selectOption({ label: 'Ca sáng' });

  await page.getByTestId('employee-username').fill('chau');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-full-name-error')).toHaveText('Vui lòng nhập họ tên.');
  await expect(page.getByTestId('employee-password-error')).toHaveText('Vui lòng nhập mật khẩu.');
  await expect(page.getByTestId('employee-full-name')).toBeFocused();
  await page.getByTestId('employee-full-name').fill('Ngô Bảo Châu');
  await expect(page.getByTestId('employee-full-name-error')).toBeEmpty();
  await page.getByTestId('employee-pay-rate').fill('35000');
  await expect(page.getByTestId('employee-pay-rate')).toHaveValue('35.000');
  await page.getByTestId('employee-password').fill('abc123');
  await page.getByTestId('employee-username').fill('LAN');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-username-error')).toHaveText('Tên đăng nhập đã có người dùng');
  await page.getByTestId('employee-username').fill(' Chau_01 ');
  await page.getByTestId('employee-submit').dblclick();
  await expect(page.getByTestId('employee-sheet')).toHaveCount(0);
  await expect(page.locator('.toast')).toHaveText('Đã lưu nhân viên.');
  await expect(page.getByTestId('people-row')).toHaveCount(8);
  const added = page.getByTestId('people-row').filter({ hasText: 'Ngô Bảo Châu' });
  await expect(added).toContainText('chau_01');
  await expect(added).toContainText('35.000 đ/giờ');
});

test('pay typed by hand stays when the type changes', async ({ page }) => {
  await signInAs(page, 'demo', '/people');
  await page.getByTestId('people-employee-add').click();
  await page.getByTestId('employee-pay-rate').fill('9000000');
  await page.getByTestId('employee-schedule-type').selectOption('shift');
  await expect(page.getByTestId('employee-pay-rate')).toHaveValue('9.000.000');
  await page.getByTestId('employee-cancel').click();
  await expect(page.getByTestId('employee-sheet')).toHaveCount(0);
});

test('edit: keep the password, refuse a taken username, block stopping someone in a shift', async ({ page }) => {
  await signInAs(page, 'demo', '/people');
  await page.locator('[data-test="people-open-profile"][data-id="3"]').click();
  await expect(page.getByTestId('employee-title')).toHaveText('Sửa hồ sơ');
  await expect(page.getByTestId('employee-username')).toHaveValue('lan');
  await expect(page.getByTestId('employee-password')).toHaveValue('');
  await expect(page.getByTestId('employee-password-hint')).toHaveText('Để trống nếu giữ mật khẩu hiện tại.');
  await expect(page.getByTestId('employee-can-edit-own-shifts')).toBeChecked();
  await page.getByTestId('employee-username').fill('minh');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-username-error')).toHaveText('Tên đăng nhập đã có người dùng');
  await page.getByTestId('employee-username').fill('lan');
  await page.getByTestId('employee-position').fill('Trưởng ca');
  await page.getByTestId('employee-submit').click();
  await expect(row(page, 3)).toContainText('Trưởng ca');

  await page.locator('[data-test="people-employee-edit"][data-id="5"]').click();
  await page.getByTestId('employee-status').selectOption('inactive');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-status-error')).toHaveText('Bổ sung giờ ra trước khi ngừng hoạt động.');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('employee-sheet')).toHaveCount(0);
});

test('a new rate dated in a closed period is refused under its field', async ({ page }) => {
  await signInAs(page, 'demo', '/people');
  await row(page, 2).click();
  await page.getByTestId('employee-pay-rate').fill('13000000');
  await page.getByTestId('employee-rate-date').fill('2026-11-20');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-rate-date-error')).toHaveText('Chọn ngày áp dụng sau kỳ công đã chốt gần nhất.');
});

test('edit pattern effective date, change password, grant account, toggle inactive -> active', async ({ page }) => {
  await signInAs(page, 'demo', '/people');

  // Edit pattern effective date & change password for Lan (id=3)
  await page.locator('[data-test="people-open-profile"][data-id="3"]').click();
  await page.getByTestId('employee-week').locator('summary').click();
  await page.getByTestId('employee-pattern0').selectOption({ label: 'Ca chiều' });
  await page.getByTestId('employee-pattern-date').fill('2026-11-30');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-pattern-date-error')).toHaveText('Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.');
  await page.getByTestId('employee-pattern-date').fill('2026-12-14');
  await page.getByTestId('employee-password').fill('newpass1');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-sheet')).toHaveCount(0);
  await expect(page.locator('.toast[data-front="true"]')).toHaveText('Đã lưu nhân viên.');

  // Grant account to employee without account (Tùng, id=8)
  await page.locator('[data-test="people-open-profile"][data-id="8"]').click();
  await page.getByTestId('employee-username').fill('tung_08');
  await page.getByTestId('employee-password').fill('abc123');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('employee-sheet')).toHaveCount(0);
  await expect(row(page, 8)).toContainText('tung_08');

  // Toggle inactive -> active for Huy (id=6)
  await page.locator('[data-test="people-open-profile"][data-id="6"]').click();
  await page.getByTestId('employee-status').selectOption('inactive');
  await page.getByTestId('employee-submit').click();
  await expect(row(page, 6)).toContainText('Ngừng hoạt động');
  await page.locator('[data-test="people-open-profile"][data-id="6"]').click();
  await page.getByTestId('employee-status').selectOption('active');
  await page.getByTestId('employee-submit').click();
  await expect(row(page, 6)).toContainText('Đang làm');
});
