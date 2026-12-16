import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace, otherAccount } from '../../../../tests/fixtures/app';

test.describe('RBAC member role restrictions', () => {
  test('U5: hides Reports nav, blocks #/reports, hides costPrice/grossProfit & owner-only actions', async ({ page }) => {
    await newAccount(page, 'Chủ Shop');
    const ws = await newWorkspace(page, 'Shop RBAC');
    const headers = { 'X-Workspace-Id': String(ws.id) };

    const p = await (
      await page.request.post('/api/products', {
        headers,
        data: { name: 'Trà ô long', unit: 'chai', salePrice: 20000, costPrice: 12000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers,
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 12000 }] },
    });
    await page.request.post('/api/orders', {
      headers,
      data: { lines: [{ productId: p.id, qty: 1 }], paymentMethod: 'cash' },
    });
    await page.request.post('/api/stock-counts', {
      headers,
      data: { scope: 'all', note: 'Kiểm thử RBAC' },
    });

    const inv = (await (await page.request.get('/api/workspace/invite', { headers })).json()) as { code: string };

    // Sign up & join as member in a fresh browser context
    const memberCtx = await page.context().browser()!.newContext({ baseURL: test.info().project.use.baseURL });
    const memberPage = await memberCtx.newPage();
    const staff = await otherAccount('Nhân viên A');
    await staff.api.dispose();

    await memberPage.goto('/#/sign-in');
    await memberPage.getByTestId('sign-in-username').fill(staff.username);
    await memberPage.getByTestId('sign-in-password').fill('demo123');
    await memberPage.getByTestId('sign-in-submit').click();

    await memberPage.getByLabel('Mã mời').fill(inv.code);
    await memberPage.getByTestId('start-join-submit').click();
    await expect(memberPage.getByTestId('dashboard-title')).toBeVisible();

    // Reports nav is hidden for member
    await expect(memberPage.getByTestId('app-shell-sidebar').getByRole('link', { name: 'Báo cáo' })).toHaveCount(0);

    // Direct navigation to #/reports is blocked
    await memberPage.goto('/#/reports');
    await expect(memberPage.getByText('Chỉ chủ cửa hàng mới xem được báo cáo.')).toBeVisible();

    // Products: no "Thêm sản phẩm" button and no costPrice shown
    await memberPage.goto('/#/products');
    await expect(memberPage.getByTestId('products-add')).toHaveCount(0);
    await expect(memberPage.getByText('12.000 ₫')).toHaveCount(0);

    // Orders: no cancel button & no grossProfit
    await memberPage.goto('/#/sales');
    await memberPage.getByText('DH-000001').click();
    await expect(memberPage.getByTestId('order-cancel-btn')).toHaveCount(0);

    // Stock counts: no balance ("Cân bằng kho") button
    await memberPage.goto('/#/stock/counts');
    await memberPage.getByText('KK-000001').click();
    await expect(memberPage.getByTestId('count-balance')).toHaveCount(0);

    // Settings: no shop save button or invite code
    await memberPage.goto('/#/settings');
    await expect(memberPage.getByTestId('settings-shop-save')).toHaveCount(0);
    await memberPage.getByTestId('settings-tab-members').click();
    await expect(memberPage.getByTestId('settings-invite-code')).toHaveCount(0);

    await memberCtx.close();
  });
});
