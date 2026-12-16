import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

const by = (page: Page, test: string, id: string | number) => page.locator(`[data-test="${test}"][data-id="${id}"]`);
const toast = (page: Page) => page.locator('.toast[data-front="true"]');
const person = (page: Page, id: number) => by(page, 'clock-clock-person', id);

test('U1 admin board: four columns with counts, filter by type', async ({ page }) => {
  await signInAs(page, 'demo', '/');
  await expect(page.getByTestId('clock-column')).toHaveCount(4);
  await expect(by(page, 'clock-column', 'working').getByTestId('clock-clock-person')).toHaveCount(3);
  await expect(by(page, 'clock-metric', 'working')).toHaveText('3');
  await expect(person(page, 5)).toContainText('Trễ 12 phút');
  await expect(person(page, 2)).toContainText('07:58');
  await expect(by(page, 'clock-column', 'working')).toContainText('Lan');
  await by(page, 'clock-home-type', 'fixed').click();
  await expect(by(page, 'clock-column', 'working').getByTestId('clock-clock-person')).toHaveCount(2);
  await by(page, 'clock-home-type', 'shift').click();
  await expect(person(page, 2)).toHaveCount(0);
  await expect(person(page, 3)).toBeVisible();
});

test('admin clocks an employee in and out from the sheet', async ({ page }) => {
  await signInAs(page, 'demo', '/');
  await person(page, 8).click();
  await expect(page.getByTestId('clock-person-title')).toHaveText('Bùi Thanh Tùng');
  await expect(page.getByTestId('clock-person-status')).toHaveText('Chưa chấm công');
  await page.getByTestId('clock-person-clock-in').click();
  await expect(toast(page)).toHaveText('Đã ghi giờ vào, trễ 15 phút.');
  await expect(by(page, 'clock-column', 'working').locator('[data-test="clock-clock-person"][data-id="8"]')).toContainText('Trễ 15 phút');
  await person(page, 2).click();
  await expect(page.getByTestId('clock-person-status')).toHaveText('Đang trong ca · Đúng giờ');
  await page.getByTestId('clock-person-clock-out').click();
  await expect(toast(page)).toHaveText('Đã ghi giờ ra.');
  await expect(by(page, 'clock-column', 'done').locator('[data-test="clock-clock-person"][data-id="2"]')).toContainText('07:58–08:15');
});

test('admin edits times: reason required, no future time, then saved', async ({ page }) => {
  await signInAs(page, 'demo', '/');
  await person(page, 5).click();
  await page.getByTestId('clock-person-edit-time').click();
  await expect(page.getByTestId('time-title')).toHaveText('Sửa giờ chấm công');
  await expect(page.getByTestId('time-in-time')).toHaveValue('08:12');
  await page.getByTestId('time-in-time').fill('09:30');
  await page.getByTestId('time-submit').click();
  await expect(page.getByTestId('time-in-time-error')).toHaveText('Giờ vào không thể ở tương lai.');
  await page.getByTestId('time-in-time').fill('08:00');
  await page.getByTestId('time-submit').click();
  await expect(page.getByTestId('time-reason-error')).toHaveText('Vui lòng nhập lý do sửa.');
  await page.getByTestId('time-reason').fill('Quên bấm');
  await page.getByTestId('time-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ chấm công.');
  await expect(page.getByTestId('time-sheet')).toHaveCount(0);
  await expect(person(page, 5)).not.toContainText('Trễ');
  await expect(person(page, 5)).toContainText('08:00');
});

test('admin enters times by hand for someone who has not clocked in', async ({ page }) => {
  await signInAs(page, 'demo', '/');
  await person(page, 8).click();
  await page.getByTestId('clock-person-edit-time').click();
  await expect(page.getByTestId('time-title')).toHaveText('Nhập giờ chấm công');
  await page.getByTestId('time-submit').click();
  await expect(page.getByTestId('time-in-time-error')).toHaveText('Vui lòng nhập giờ vào.');
  await page.getByTestId('time-in-time').fill('08:05');
  await page.getByTestId('time-submit').click();
  await expect(toast(page)).toHaveText('Đã lưu giờ chấm công.');
  await expect(by(page, 'clock-column', 'working').locator('[data-test="clock-clock-person"][data-id="8"]')).toBeVisible();
});

test('employee in a shift: status, clock out, week strip and stats', async ({ page }) => {
  await signInAs(page, 'lan', '/');
  await expect(page.getByTestId('clock-status')).toHaveText('Đang trong ca · Đúng giờ');
  await expect(page.getByTestId('clock-week-day')).toHaveCount(7);
  await expect(by(page, 'clock-metric', 'leave')).toContainText('ngày');
  await expect(by(page, 'clock-metric', 'hours')).toHaveAttribute('href', /#\/records\?tab=attendance&period=/);
  await page.getByTestId('clock-clock-out').click();
  await expect(toast(page)).toContainText('Đã ghi giờ ra.');
  await expect(page.getByTestId('clock-done')).toContainText('Đã ra ca lúc 08:15');
  await expect(page.getByTestId('clock-clock-in')).toHaveCount(0);
});

test('U2 employee not yet in: clock in from the card', async ({ page }) => {
  await signInAs(page, 'huy', '/');
  await expect(page.getByTestId('clock-status')).toHaveText('Chưa chấm công');
  await page.getByTestId('clock-clock-in').click();
  await expect(toast(page)).toHaveText('Đã ghi giờ vào.');
  await expect(page.getByTestId('clock-clock-out')).toBeVisible();
  await expect(page.getByText(/Đã vào lúc 08:15/)).toBeVisible();
});
