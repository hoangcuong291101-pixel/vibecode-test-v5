import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('shell widgets (GlobalSearch, StockAlertBell, ShopSwitcher, ModeToggle)', () => {
  test('toggles dark/light mode, searches globally, views low stock bell, and switches shops', async ({ page }) => {
    await newAccount(page);
    const ws1 = await newWorkspace(page, 'Shop Một');
    const ws2 = await newWorkspace(page, 'Shop Hai');

    // Seed a low-stock product & customer in Shop Hai (or whichever is active)
    await page.request.post('/api/products', {
      headers: { 'X-Workspace-Id': String(ws1.id) },
      data: { name: 'Cà phê đặc biệt', unit: 'gói', salePrice: 90000, lowStockThreshold: 5 },
    });
    await page.request.post('/api/customers', {
      headers: { 'X-Workspace-Id': String(ws1.id) },
      data: { name: 'Chị Lan', phone: '0901234567' },
    });

    await page.goto('/#/');
    await expect(page.getByTestId('dashboard-title')).toBeVisible();
    const isMobile = (page.viewportSize()?.width ?? 1440) < 1024;
    const menuBtn = page.getByRole('button', { name: 'Mở menu' });

    // Ensure ws1 is active first, then switch to ws2 and back to ws1
    if (isMobile) await menuBtn.click();
    const shopBtn = isMobile ? page.getByTestId('app-shell-shop').last() : page.getByTestId('app-shell-shop').first();
    await shopBtn.click();
    await page.getByRole('menuitem', { name: ws1.name }).click();
    await expect(shopBtn).toContainText(ws1.name);
    await expect(page.getByRole('menu')).toHaveCount(0);

    await shopBtn.click();
    await page.getByRole('menuitem', { name: ws2.name }).click();
    await expect(shopBtn).toContainText(ws2.name);
    await expect(page.getByRole('menu')).toHaveCount(0);

    await shopBtn.click();
    await page.getByRole('menuitem', { name: ws1.name }).click();
    await expect(shopBtn).toContainText(ws1.name);

    // Reload so mobile drawer is closed cleanly
    await page.reload();
    await expect(page.getByTestId('dashboard-title')).toBeVisible();

    // ModeToggle switches data-mode between light and dark
    const toggleDark = page.getByRole('button', { name: 'Chuyển sang giao diện tối' });
    await toggleDark.click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    const toggleLight = page.getByRole('button', { name: 'Chuyển sang giao diện sáng' });
    await toggleLight.click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

    // StockAlertBell shows low stock product
    await page.getByTestId('stock-alert-bell').click();
    await expect(page.getByRole('button', { name: /Cà phê đặc biệt/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Cảnh báo kho (1)')).toHaveCount(0);

    // GlobalSearch finds product and navigates
    await page.getByTestId('global-search-input').fill('Cà phê');
    await expect(page.getByRole('button', { name: /Cà phê đặc biệt/ }).first()).toBeVisible();
    await page.getByRole('button', { name: /Cà phê đặc biệt/ }).first().click();
    await expect(page).toHaveURL(/#\/products/);
  });
});
