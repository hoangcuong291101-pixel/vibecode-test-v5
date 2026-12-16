import { expect, test } from '@playwright/test';
import { describeInput, selectOption, showSidebar, signIn } from '../../../../tests/fixtures/app';

const QUERY_LONG = 'Từ khoá tìm kiếm tối đa 100 ký tự.';

test('U3: tìm không dấu từ thanh bên và lọc kết quả', async ({ page }) => {
  await signIn(page);
  const sidebar = await showSidebar(page);
  const input = sidebar.getByTestId('sidebar-search');
  await input.fill('chot noi dung');
  await input.press('Enter');
  await expect(page.getByTestId('search-title')).toContainText('Kết quả cho "chot noi dung"');
  await expect(page.getByTestId('task-row')).toHaveCount(1);
  await expect(page.getByTestId('task-row')).toContainText('Chốt nội dung bài đăng Tết');
  await selectOption(page.getByTestId('search-filter-status'), 'Đã xong (Phòng Marketing)');
  await expect(page.getByTestId('search-empty')).toContainText('Không tìm thấy việc nào.');
  await page.goto('/#/search');
  await expect(page.getByTestId('search-empty')).toContainText('Nhập từ khoá để tìm việc.');
});

test('thành viên không thấy việc giao cho người khác', async ({ page }) => {
  await signIn(page, 'hoa');
  await page.goto('/#/search?q=chot+noi+dung');
  await expect(page.getByTestId('search-empty')).toContainText('Không tìm thấy việc nào.');
  await page.goto('/#/search?q=cap+nhat+bang');
  await expect(page.getByTestId('task-row')).toContainText('Cập nhật bảng theo dõi khách hàng');
});

test('ô tìm ở thanh bên: quá 100 ký tự báo dưới ô, không mở trang tìm; rỗng bỏ qua; 100 emoji, dấu cách hai đầu và không dấu được nhận', async ({ page }) => {
  await signIn(page);
  let sidebar = await showSidebar(page);
  let input = sidebar.getByTestId('sidebar-search');
  const searchRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/search') searchRequests.push(request.url());
  });
  for (const value of ['x'.repeat(101), '🧪'.repeat(101)]) {
    await test.step(describeInput(value), async () => {
      await input.fill(value);
      await input.press('Enter');
      await expect(sidebar.getByTestId('sidebar-search-error')).toHaveText(QUERY_LONG);
      await expect(input).toBeFocused();
      await expect(page).not.toHaveURL(/#\/search/);
    });
  }
  await input.pressSequentially('a');
  await expect(sidebar.getByTestId('sidebar-search-error')).toHaveCount(0);
  for (const value of ['', '   ']) {
    await input.fill(value);
    await input.press('Enter');
    await expect(page.getByTestId('my-tasks-title')).toBeVisible();
    await expect(sidebar.getByTestId('sidebar-search-error')).toHaveCount(0);
  }
  expect(searchRequests).toEqual([]);

  await input.fill('🧪'.repeat(100));
  await input.press('Enter');
  await expect(page.getByTestId('search-title')).toContainText(`Kết quả cho "${'🧪'.repeat(100)}"`);
  await expect(page.getByTestId('search-empty')).toContainText('Không tìm thấy việc nào.');

  const counts: number[] = [];
  for (const value of [' băng rôn ', 'bang ron']) {
    await test.step(describeInput(value), async () => {
      sidebar = await showSidebar(page);
      input = sidebar.getByTestId('sidebar-search');
      await input.fill(value);
      await input.press('Enter');
      await expect(page.getByTestId('search-title')).toContainText(`Kết quả cho "${value.trim()}"`);
      await expect(page.getByTestId('task-row').filter({ hasText: 'In băng rôn khai trương' })).toBeVisible();
      counts.push(await page.getByTestId('task-row').count());
    });
  }
  expect(counts[0]).toBe(counts[1]);
});

test('URL tìm kiếm: từ khoá quá dài báo lỗi, trạng thái và trang lạ về mặc định', async ({ page }) => {
  await signIn(page);
  await page.goto(`/#/search?q=${'x'.repeat(101)}`);
  await expect(page.getByTestId('search-query-error')).toHaveText(QUERY_LONG);
  await expect(page.getByTestId('task-row')).toHaveCount(0);
  await page.goto('/#/search?q=chot+noi+dung&status=other&page=abc');
  await expect(page.getByTestId('search-filter-status')).toContainText('Mọi trạng thái');
  await expect(page.getByTestId('task-row')).toContainText('Chốt nội dung bài đăng Tết');
  const statusesResponse = await page.request.get('/api/workspace/statuses', { headers: { 'X-Workspace-Id': '1' } });
  const done = (await statusesResponse.json()).items.find((status: { isComplete: boolean }) => status.isComplete);
  await page.goto(`/#/search?q=chot+noi+dung&status=${done.id}&page=0`);
  await expect(page.getByTestId('search-filter-status')).toContainText('Đã xong (Phòng Marketing)');
  await expect(page.getByTestId('search-empty')).toContainText('Không tìm thấy việc nào.');
});
