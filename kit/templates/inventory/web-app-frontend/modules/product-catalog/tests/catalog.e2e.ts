import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('catalog screen', () => {
  test('manages categories & suppliers CRUD and blocks deleting category with products', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Danh Mục');

    await page.goto('/#/catalog');

    // Add category
    await page.getByTestId('category-new-name').fill('Đồ uống');
    await page.getByTestId('category-add-submit').click();
    await expect(page.getByText('Đã thêm danh mục.')).toBeVisible();

    // Add second category and delete it
    await page.getByTestId('category-new-name').fill('Gia vị');
    await page.getByTestId('category-add-submit').click();
    await expect(page.getByRole('cell', { name: 'Gia vị', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Xoá Gia vị' }).click();
    await page.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(page.getByText('Đã xoá danh mục.')).toBeVisible();

    // Rename Đồ uống -> Nước giải khát
    await page.getByRole('button', { name: 'Sửa', exact: true }).first().click();
    const renameInput = page.locator('table input[type="text"]');
    await renameInput.fill('Nước giải khát');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Nước giải khát', exact: true })).toBeVisible();

    // Create product in that category via API -> delete category is blocked (409)
    const cats = (await (await page.request.get('/api/categories', { headers: { 'X-Workspace-Id': String(ws.id) } })).json()) as {
      items: Array<{ id: number }>;
    };
    await page.request.post('/api/products', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { name: 'Trà xanh', unit: 'chai', categoryId: cats.items[0].id, salePrice: 10000 },
    });
    await page.reload();
    await page.getByRole('button', { name: 'Xoá Nước giải khát' }).click();
    await page.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(page.getByText('Danh mục đang có sản phẩm, hãy chuyển sản phẩm sang danh mục khác trước.')).toBeVisible();

    // Switch to Suppliers tab -> add, edit, delete supplier
    await page.getByRole('tab', { name: 'Nhà cung cấp' }).click();
    await page.getByTestId('supplier-add').click();
    await page.getByLabel('Tên nhà cung cấp').fill('NCC Minh Phát');
    await page.getByLabel('Điện thoại').fill('0901234567');
    await page.locator('form button[type="submit"]').last().click();
    await expect(page.getByText('Đã thêm nhà cung cấp.')).toBeVisible();
    await expect(page.getByText('NCC Minh Phát')).toBeVisible();

    await page.getByRole('button', { name: 'Xoá NCC Minh Phát' }).click();
    await page.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(page.getByText('Đã xoá nhà cung cấp.')).toBeVisible();
  });
});
