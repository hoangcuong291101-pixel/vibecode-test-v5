import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace, otherAccount } from '../../../../tests/fixtures/app';

test.describe('settings screen', () => {
  test('U4: edits shop & receipt settings and validates phone/footer', async ({ page }) => {
    await newAccount(page);
    await newWorkspace(page, 'Tạp hoá An');

    await page.goto('/#/settings');
    await expect(page.getByTestId('settings-shop-form')).toBeVisible();

    await page.getByTestId('settings-shop-phone').fill('abc');
    await page.getByTestId('settings-shop-save').click();
    await expect(page.getByTestId('settings-shop-phone-error')).toHaveText('Số điện thoại không hợp lệ.');

    await page.getByTestId('settings-shop-phone').fill('0283 822 1234');
    await page.getByTestId('settings-shop-footer').fill('1\n2\n3\n4');
    await page.getByTestId('settings-shop-save').click();
    await expect(page.getByTestId('settings-shop-footer-error')).toHaveText('Chân phiếu tối đa 200 ký tự và 3 dòng.');

    await page.getByTestId('settings-shop-footer').fill('Cảm ơn quý khách!');
    await page.getByTestId('settings-shop-address').fill('12 Lê Lợi');
    await page.getByTestId('settings-shop-size-a5').click();
    await page.getByTestId('settings-shop-save').click();
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible();

    await page.getByTestId('settings-tab-members').click();
    await expect(page.getByTestId('settings-invite-code')).toBeVisible();

    await page.getByTestId('settings-tab-permissions').click();
    await expect(page.getByTestId('settings-permissions-table')).toBeVisible();
  });

  test('U3: renews invite and removes member', async ({ page }) => {
    await newAccount(page, 'Chủ Cũ');
    const ws = await newWorkspace(page, 'Cửa hàng Gốc');
    const headers = { 'X-Workspace-Id': String(ws.id) };
    const inv = (await (await page.request.get('/api/workspace/invite', { headers })).json()) as { code: string };

    // Add member via API
    const m1 = await otherAccount('Nhân viên Một');
    await m1.api.post(`/api/invites/${inv.code}/join`);
    await m1.api.dispose();

    await page.goto('/#/settings?tab=members');
    const oldCode = await page.getByTestId('settings-invite-code').textContent();
    await page.getByRole('button', { name: 'Tạo mã mới' }).click();
    await page.getByRole('button', { name: 'Tạo mã mới' }).last().click();
    await expect(page.getByTestId('settings-invite-code')).not.toHaveText(oldCode ?? '');

    // Remove Nhân viên Một
    await page.getByRole('row', { name: /Nhân viên Một/ }).getByRole('button', { name: 'Xoá' }).click();
    await page.getByRole('button', { name: 'Xoá thành viên' }).click();
    await expect(page.getByText('Đã xoá thành viên.')).toBeVisible();
  });
});
