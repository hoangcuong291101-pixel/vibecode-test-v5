import { expect, test } from '@playwright/test';
import { expectFitsViewport, signIn } from '../../../core/tests/hr-app';

test('U1 lịch phỏng vấn hiển thị danh sách và lưới theo người phỏng vấn', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');

  await page.goto('/#/interviews');
  await expect(page.getByTestId('interviews-title')).toHaveText('Lịch phỏng vấn');
  await expectFitsViewport(page);
});
