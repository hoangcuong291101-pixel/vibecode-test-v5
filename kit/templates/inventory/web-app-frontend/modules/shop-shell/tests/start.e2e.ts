import { expect, test } from '@playwright/test';
import { newAccount, otherAccount } from '../../../../tests/fixtures/app';

test.describe('start screen', () => {
  test('U2: creates a new shop and validates empty / long name', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/start');
    await expect(page.getByTestId('start-create-name')).toBeVisible();

    await page.getByTestId('start-create-submit').click();
    await expect(page.getByTestId('start-create-name-error')).toHaveText('Tên cửa hàng không được để trống.');

    await page.getByTestId('start-create-name').fill('a'.repeat(61));
    await page.getByTestId('start-create-submit').click();
    await expect(page.getByTestId('start-create-name-error')).toHaveText('Tên cửa hàng tối đa 60 ký tự.');

    await page.getByTestId('start-create-name').fill('Tạp hoá Minh An');
    await page.getByTestId('start-create-submit').click();

    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByTestId('app-shell-shop')).toContainText('Tạp hoá Minh An');
  });

  test('U3: shows error for invalid invite code and joins shop with valid code', async ({ page }) => {
    // Owner creates workspace via API
    const owner = await otherAccount('Chủ Shop');
    const ws = await (await owner.api.post('/api/workspaces', { data: { name: 'Shop Mời' } })).json();
    const inv = (await (
      await owner.api.get('/api/workspace/invite', { headers: { 'X-Workspace-Id': String(ws.id) } })
    ).json()) as { code: string };
    await owner.api.dispose();

    await newAccount(page);
    await page.goto('/#/start');
    await page.getByTestId('start-join-code').fill('ZZZZ-9999');
    await page.getByTestId('start-join-submit').click();
    await expect(page.getByTestId('start-join-error')).toHaveText('Mã mời không đúng hoặc đã hết hạn.');

    await page.getByTestId('start-join-code').fill(inv.code);
    await page.getByTestId('start-join-submit').click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByTestId('app-shell-shop')).toContainText('Shop Mời');
  });
});
