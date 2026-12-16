import { expect, test } from '@playwright/test';
import { describeInput, expectFitsViewport, selectOption, signIn } from '../../../../tests/fixtures/app';

test('danh sách nhóm: phân trang, tìm không dấu và lọc', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/1');
  await expect(page.getByTestId('team-title')).toContainText('Phòng Marketing');
  await expect(page.getByTestId('task-row')).toHaveCount(20);
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByTestId('task-row')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  const query = page.getByTestId('team-tasks-query');
  await query.fill('hoa sen');
  await expect(page.getByTestId('task-row')).toHaveCount(1);
  await expect(page.getByTestId('task-row')).toContainText('Gửi báo giá cho khách Hoa Sen');
  await selectOption(page.getByTestId('team-tasks-filter-status'), 'Đã xong');
  await expect(page.getByText('Không tìm thấy việc nào.', { exact: true })).toBeVisible();
  await expectFitsViewport(page);
});

test('thành viên bị chặn khi mở URL nhóm', async ({ page }) => {
  await signIn(page, 'hoa');
  await page.goto('/#/teams/1');
  await expect(page.getByRole('heading', { name: 'Bạn không xem được trang nhóm này.' })).toBeVisible();
  await expect(page.getByTestId('team-tab-tasks')).toHaveCount(0);
  await page.getByRole('link', { name: 'Về Việc của tôi' }).click();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
});

test('lọc người làm, hạn và nhãn rồi xoá bộ lọc', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/1');
  await expect(page.getByTestId('task-row')).toHaveCount(20);
  await selectOption(page.getByTestId('team-tasks-filter-assignee'), 'Chưa giao');
  await expect(page).toHaveURL(/assignee=none/);
  await selectOption(page.getByTestId('team-tasks-filter-due'), 'Hôm nay');
  await expect(page).toHaveURL(/due=today/);
  await selectOption(page.getByTestId('team-tasks-filter-label'), 'Gấp');
  await expect(page.getByTestId('task-row')).toHaveCount(1);
  await expect(page.getByTestId('task-row')).toContainText('In băng rôn khai trương');
  await selectOption(page.getByTestId('team-tasks-sort'), 'Sắp xếp: Mới nhất');
  await expect(page).toHaveURL(/sort=newest/);
  await page.getByTestId('team-tasks-clear-filters').click();
  await expect(page.getByTestId('task-row')).toHaveCount(20);
});

test('ô tìm trong nhóm: quá 100 ký tự báo dưới ô, không đổi URL; 100 emoji, dấu cách hai đầu, không dấu được nhận; rỗng bỏ lọc', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/1');
  const rows = page.getByTestId('task-row');
  await expect(rows).toHaveCount(20);
  const query = page.getByTestId('team-tasks-query');
  for (const value of ['x'.repeat(101), '🧪'.repeat(101)]) {
    await test.step(describeInput(value), async () => {
      await query.fill(value);
      await expect(page.getByTestId('team-tasks-query-error')).toHaveText('Từ khoá tìm kiếm tối đa 100 ký tự.');
      await expect(page).not.toHaveURL(/q=/);
      await expect(rows).toHaveCount(20);
    });
  }
  await query.pressSequentially('a');
  await expect(page.getByTestId('team-tasks-query-error')).toHaveCount(0);

  await query.fill('🧪'.repeat(100));
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByTestId('team-tasks-empty')).toContainText('Không tìm thấy việc nào.');
  const counts: number[] = [];
  for (const value of [' băng rôn ', 'bang ron']) {
    await test.step(describeInput(value), async () => {
      await query.fill(value);
      await expect(query).toHaveValue(value.trim());
      await expect(rows.filter({ hasText: 'In băng rôn khai trương' })).toBeVisible();
      counts.push(await rows.count());
    });
  }
  expect(counts[0]).toBe(counts[1]);
  await query.fill('   ');
  await expect(page).not.toHaveURL(/q=/);
  await expect(rows).toHaveCount(20);
});

test('bộ lọc nhóm: giá trị lạ trên URL về mặc định, giá trị có thật được áp dụng', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/1?assignee=-1&due=unknown&priority=other&label=abc&sort=abc&status=other&page=0');
  await expect(page.getByTestId('task-row')).toHaveCount(20);
  await expect(page.getByTestId('team-tasks-filter-assignee')).toContainText('Mọi người làm');
  await expect(page.getByTestId('team-tasks-filter-due')).toContainText('Mọi hạn');
  await expect(page.getByTestId('team-tasks-filter-label')).toContainText('Mọi nhãn');
  await expect(page.getByTestId('team-tasks-sort')).toContainText('Sắp xếp: Hạn chót');
  await expect(page.getByTestId('team-tasks-filter-status')).toContainText('Mọi trạng thái');
  await page.goto('/#/teams/1?assignee=none&due=today&priority=high&label=1&sort=newest&page=abc');
  await expect(page.getByTestId('task-row')).toHaveCount(1);
  await expect(page.getByTestId('task-row')).toContainText('In băng rôn khai trương');
});
