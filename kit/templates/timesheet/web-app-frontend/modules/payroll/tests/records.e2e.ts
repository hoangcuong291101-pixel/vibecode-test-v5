import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, test: string, id: string | number) => page.locator(`[data-test="${test}"][data-id="${id}"]`);
const toast = (page: Page) => page.locator('.toast[data-front="true"]');
const money = (text: string) => Number(text.replace(/[^\d−-]/g, '').replace('−', '-'));

test('U1 admin period list: milestones, states and open reports', async ({ page }) => {
  await signInAs(page, 'demo', '/records');
  await expect(page.getByTestId('records-open-period')).toHaveCount(3);
  await expect(by(page, 'records-open-period', '2026-12')).toContainText('Đang ghi công');
  await expect(by(page, 'records-open-period', '2026-12')).toContainText('Chưa tính');
  await expect(by(page, 'records-open-period', '2026-11')).toContainText('Đang soát');
  await expect(by(page, 'records-open-period', '2026-11').getByTestId('records-open-reports')).toHaveText('1 báo sai');
  await expect(by(page, 'records-open-period', '2026-10').locator('.chip')).toHaveText(['Đã chốt', 'Đã chốt']);
  await by(page, 'records-open-period', '2026-11').click();
  await expect(page.getByTestId('records-detail-title')).toHaveText('Bảng công tháng 11/2026');
  await expect(page.getByTestId('records-state')).toHaveText('Đã chốt');
  await expect(page.locator('.hint-box')).toContainText('Đã chốt ngày 03/12/2026. Không sửa được nữa.');
  await expect(page.getByTestId('records-row')).toHaveCount(6);
  await by(page, 'records-tab', 'payroll').click();
  await expect(page.getByTestId('records-detail-title')).toHaveText('Bảng lương tháng 11/2026');
  await page.getByTestId('records-back').click();
  await expect(page.getByTestId('records-open-period')).toHaveCount(3);
});

test('admin attendance of the running period: days of one person, add an entry, CSV', async ({ page }) => {
  await signInAs(page, 'demo', '/records?tab=attendance&period=2026-12');
  await expect(page.locator('.hint-box')).toContainText('đã tính đến hết 08/12/2026');
  await expect(page.getByTestId('records-row')).toHaveCount(7);
  await by(page, 'records-open-person', 5).click();
  await expect(page.getByTestId('days-title')).toHaveText('Công từng ngày');
  await expect(page.getByTestId('days-day').first()).toContainText('Thiếu giờ ra');
  await expect(page.getByTestId('days-day').first()).toContainText("Trễ 12'");
  await page.getByTestId('days-add').click();
  await page.getByTestId('add-entry-date').fill('2026-12-20');
  await page.getByTestId('add-entry-submit').click();
  await expect(page.getByTestId('add-entry-date-error')).toHaveText('Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.');
  await page.getByTestId('add-entry-date').fill('2026-12-06');
  await page.getByTestId('add-entry-submit').click();
  await expect(page.getByTestId('time-title')).toHaveText('Nhập giờ chấm công');
  await page.getByTestId('time-in-time').fill('09:00');
  await page.getByTestId('time-out-at').fill('2026-12-06T12:00');
  await page.getByTestId('time-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ chấm công.');
  await expect(by(page, 'days-day', '2026-12-06')).toContainText('09:00');
  await page.getByTestId('days-cancel').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('records-export-csv').click();
  expect((await download).suggestedFilename()).toBe('bang-cong-2026-12.csv');
  await expect(toast(page)).toHaveText('Đã xuất tệp bang-cong-2026-12.csv.');
});

test('admin payroll: empty before attClose, payslip changes while under review', async ({ page }) => {
  await signInAs(page, 'demo', '/records?tab=payroll&period=2026-12');
  await expect(page.getByTestId('records-empty')).toContainText('Bảng lương sẽ tự tính ngày 03/01/2027, ngay khi chốt công.');
  await expect(page.getByTestId('records-open-attendance')).toBeVisible();
  await page.goto('/#/records?tab=payroll&period=2026-11');
  await expect(page.getByTestId('records-row')).toHaveCount(6);
  await by(page, 'records-open-person', 2).click();
  const net = money(await page.getByTestId('payslip-net').innerText());
  await page.getByTestId('payslip-submit').click();
  await expect(page.getByTestId('payslip-name-error')).toHaveText('Vui lòng nhập tên khoản.');
  await page.getByTestId('payslip-name').fill('Thưởng doanh số');
  await page.getByTestId('payslip-value').fill('300000');
  await page.getByTestId('payslip-reason').fill('Vượt chỉ tiêu');
  await page.getByTestId('payslip-submit').click();
  await expect(toast(page)).toHaveText('Đã thêm khoản phát sinh.');
  await expect(async () => {
    expect(money(await page.getByTestId('payslip-net').innerText())).toBe(net + 300000);
  }).toPass();
  const extra = page.getByTestId('payslip-item').filter({ hasText: 'Thưởng doanh số' });
  await expect(extra).toContainText('Sửa tay');
  await extra.getByTestId('payslip-edit-item').click();
  await expect(page.getByTestId('pay-item-title')).toHaveText('Sửa khoản · Thưởng doanh số');
  await page.getByTestId('pay-item-value').fill('200.000');
  await page.getByTestId('pay-item-submit').click();
  await expect(page.getByTestId('pay-item-reason-error')).toHaveText('Vui lòng nhập lý do.');
  await page.getByTestId('pay-item-reason').fill('Giảm theo quy định');
  await page.getByTestId('pay-item-submit').click();
  await expect(toast(page)).toHaveText('Đã sửa khoản.');
  await expect(async () => {
    expect(money(await page.getByTestId('payslip-net').innerText())).toBe(net + 200000);
  }).toPass();
  await page.getByTestId('payslip-item').filter({ hasText: 'Thưởng doanh số' }).getByTestId('payslip-remove-item').click();
  await expect(page.getByTestId('confirm-title')).toHaveText('Bỏ khoản này khỏi phiếu?');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã bỏ khoản.');
  await expect(page.getByTestId('payslip-item').filter({ hasText: 'Thưởng doanh số' })).toHaveCount(0);
  await expect(async () => {
    expect(money(await page.getByTestId('payslip-net').innerText())).toBe(net);
  }).toPass();
});

test('admin marks a report handled with a reply', async ({ page }) => {
  await signInAs(page, 'demo', '/records?tab=payroll&period=2026-11');
  await expect(by(page, 'records-report', 1)).toContainText('Nguyễn Thị Lan');
  await by(page, 'records-report-done', 1).click();
  await page.getByTestId('confirm-textarea').fill('Đã sửa giờ ra ngày 11/11.');
  await page.getByTestId('confirm-dlg-ok').click();
  await expect(toast(page)).toHaveText('Đã xử lý báo sai.');
  await expect(by(page, 'records-report', 1)).toContainText('Đã xử lý');
  await expect(by(page, 'records-report', 1)).toContainText('Admin: Đã sửa giờ ra ngày 11/11.');
  await expect(by(page, 'records-report-done', 1)).toHaveCount(0);
});

test('employee sees only their own rows and reports a mistake within the window', async ({ page }) => {
  await signInAs(page, 'lan', '/records');
  await expect(page.getByTestId('records-open-period')).toHaveCount(3);
  await expect(page.getByTestId('records-export-csv')).toHaveCount(0);
  await page.goto('/#/records?tab=payroll&period=2026-11');
  await expect(page.getByTestId('records-row')).toHaveCount(1);
  await expect(page.getByTestId('records-report-done')).toHaveCount(0);
  await page.getByTestId('records-report-add').click();
  await expect(page.getByTestId('report-title')).toHaveText('Báo sai bảng lương');
  await page.getByTestId('report-submit').click();
  await expect(page.getByTestId('report-message-error')).toHaveText('Vui lòng mô tả chỗ sai.');
  await page.getByTestId('report-message').fill('Thiếu phụ cấp ăn trưa ngày 20/11.');
  await page.getByTestId('report-submit').click();
  await expect(toast(page)).toHaveText('Đã gửi báo sai cho admin.');
  await expect(page.getByTestId('records-report')).toHaveCount(2);
  await by(page, 'records-tab', 'attendance').click();
  await expect(page.getByTestId('records-report-add')).toHaveCount(0);
  await page.goto('/#/records?tab=attendance&period=2026-12');
  await expect(page.getByTestId('records-row')).toHaveCount(1);
  await by(page, 'records-open-person', 3).click();
  await expect(page.getByTestId('days-day').first()).toBeVisible();
  await expect(page.getByTestId('days-edit-time')).toHaveCount(0);
  await expect(page.getByTestId('days-sheet').getByTestId('records-report-add')).toBeVisible();
  await page.getByTestId('days-sheet').getByTestId('records-report-add').click();
  await expect(page.getByTestId('report-title')).toHaveText('Báo sai bảng công');
  await page.getByTestId('report-message').fill('Ngày 05/12 em ra lúc 17:30.');
  await page.getByTestId('report-submit').click();
  await expect(toast(page)).toHaveText('Đã gửi báo sai cho admin.');
});

test('edit attendance time from days sheet, export payroll CSV, and locked period hides edit controls', async ({ page }) => {
  await signInAs(page, 'demo', '/records?tab=attendance&period=2026-12');
  await by(page, 'records-open-person', 5).click();
  await by(page, 'days-day', '2026-12-08').getByTestId('days-edit-time').click();
  await expect(page.getByTestId('time-title')).toHaveText('Sửa giờ chấm công');
  await page.getByTestId('time-in-time').fill('08:05');
  await page.getByTestId('time-reason').fill('Sửa giờ vào');
  await page.getByTestId('time-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ chấm công.');
  await expect(by(page, 'days-day', '2026-12-08')).toContainText('08:05');
  await page.getByTestId('days-cancel').click();

  // Export payroll CSV in 2026-11
  await page.goto('/#/records?tab=payroll&period=2026-11');
  const download = page.waitForEvent('download');
  await page.getByTestId('records-export-csv').click();
  expect((await download).suggestedFilename()).toBe('bang-luong-dang-soat-2026-11.csv');

  // Locked period 2026-10 hides add/edit/remove buttons, then switch to next period
  await page.goto('/#/records?tab=attendance&period=2026-10');
  await by(page, 'records-open-person', 2).click();
  await expect(page.getByTestId('days-add')).toHaveCount(0);
  await expect(page.getByTestId('days-edit-time')).toHaveCount(0);
  await page.getByTestId('days-cancel').click();
  await by(page, 'records-tab', 'payroll').click();
  await by(page, 'records-open-person', 2).click();
  await expect(page.getByTestId('payslip-submit')).toHaveCount(0);
  await expect(page.getByTestId('payslip-edit-item')).toHaveCount(0);
  await expect(page.getByTestId('payslip-remove-item')).toHaveCount(0);
  await page.getByTestId('payslip-cancel').click();

  await page.getByTestId('records-back').click();
  await by(page, 'records-open-period', '2026-11').click();
  await expect(page.getByTestId('records-detail-title')).toHaveText('Bảng lương tháng 11/2026');
});
