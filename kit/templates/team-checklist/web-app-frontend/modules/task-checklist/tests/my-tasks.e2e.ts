import { expect, test } from '@playwright/test';

import { expectFitsViewport, newAccount, newWorkspace, selectOption, showSidebar, signIn, uniqueName, watchWrites } from '../../../../tests/fixtures/app';

test('U1: Kanban keeps card actions and allows dragging from the whole card', async ({ page, isMobile }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const headers = { 'X-Workspace-Id': String(id) };
  const destinationStatus = await (await page.request.post('/api/workspace/statuses', {
    headers, data: { name: 'Ready', color: 'teal' },
  })).json();
  const { user } = await (await page.request.get('/api/auth/me')).json();
  const task = await (await page.request.post('/api/tasks', {
    headers, data: { title: 'Kanban QA', description: 'Task description', dueDate: '2030-01-01', assigneeId: user.id },
  })).json();
  await page.goto(`/#/?view=kanban&team=${id}`);
  const board = page.getByTestId('my-tasks-kanban');
  const card = board.getByTestId('my-tasks-kanban-card').and(page.locator(`[data-id="${task.id}"]`));
  await expect(card).toContainText('Task description');
  await expect(card.getByTestId('task-due')).toBeVisible();
  await expect(card.getByTestId('task-edit')).toHaveCount(0);
  await expect(card.getByTestId('task-delete')).toHaveCount(0);
  const destination = board.getByTestId('my-tasks-kanban-column').and(page.locator(`[data-id="${destinationStatus.id}"]`));
  const sourceId = task.taskStatus.id;
  const source = board.getByTestId('my-tasks-kanban-column').and(page.locator(`[data-id="${sourceId}"]`));
  const trigger = card.getByTestId('task-status');
  if (!isMobile) {
    const background = await card.getByTestId('task-row').evaluate(element => getComputedStyle(element).backgroundColor);
    await card.getByTestId('task-description').hover();
    await expect.poll(async () => card.getByTestId('task-row').evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(background);
    await expect(card.getByTestId('task-row')).toHaveCSS('background-color', 'color(srgb 0.964706 0.965647 0.96502)');
  }
  const startBox = (await trigger.boundingBox())!;
  const targetBox = (await destination.locator('[data-rfd-droppable-id]').boundingBox())!;
  const boardBox = (await board.boundingBox())!;
  const start = { x: startBox.x + startBox.width / 2, y: startBox.y + startBox.height / 2 };
  const end = { x: Math.min(boardBox.x + boardBox.width - 24, targetBox.x + targetBox.width / 2), y: Math.max(start.y, targetBox.y + 48) };
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await expect(card).toHaveCSS('position', 'fixed');
    for (let step = 1; step <= 8; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [
        { x: start.x + (end.x - start.x) * step / 8, y: start.y + (end.y - start.y) * step / 8 },
      ] });
    }
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await page.mouse.up();
  }
  await expect(destination.getByTestId('my-tasks-kanban-card')).toHaveCount(1);
  await selectOption(trigger, task.taskStatus.name);
  await expect(source.getByTestId('my-tasks-kanban-card')).toHaveCount(1);
  const handle = card.getByTestId('my-tasks-kanban-handle');
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(destination.getByTestId('my-tasks-kanban-card').and(page.locator(`[data-id="${task.id}"]`))).toHaveCount(1);
  await card.getByTestId('my-tasks-kanban-open').click();
  await expect(page.getByTestId('task-edit-sheet')).toBeVisible();
});

test('danh sách mặc định, lọc theo trạng thái và chuyển sang Theo hạn', async ({ page }) => {
  await signIn(page);
  await expect(page.getByTestId('my-tasks-view-list')).toHaveAttribute('aria-pressed', 'true');
  const cards = page.getByTestId('task-row');
  await expect(cards.filter({ hasText: 'Chốt nội dung bài đăng Tết' })).toBeVisible();
  await selectOption(page.getByTestId('my-tasks-filter-status'), 'Đã xong (Phòng Marketing)');
  await expect(page).toHaveURL(/status=\d+/);
  await expect(cards.filter({ hasText: 'Họp khởi động chiến dịch Tết' })).toBeVisible();
  await expect(cards.filter({ hasText: 'Chốt nội dung bài đăng Tết' })).toHaveCount(0);
  await page.getByTestId('my-tasks-clear-filters').click();
  await page.getByTestId('my-tasks-view-due').click();
  await expect(page).toHaveURL(/view=due/);
  await expect(page.getByRole('region', { name: 'Quá hạn' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Hôm nay', exact: true })).toBeVisible();
  await expectFitsViewport(page);
});

test('lỗi mạng khi tải và thử lại', async ({ page }) => {
  await page.route(/\/api\/my-tasks(?:\?(?!view=open-count)|$)/, (route) => route.abort(), { times: 1 });
  await signIn(page);
  await expect(page.getByTestId('my-tasks-error')).toBeVisible();
  await page.getByTestId('my-tasks-retry').click();
  await expect(page.getByTestId('task-row').first()).toBeVisible();
});

test('lọc theo nhóm và nhãn, đổi nhóm bỏ nhãn cũ', async ({ page }) => {
  await signIn(page);
  const team = page.getByTestId('my-tasks-filter-team');
  const label = page.getByTestId('my-tasks-filter-label');
  await expect(page.getByTestId('task-row').first()).toBeVisible();
  await selectOption(team, 'Phòng Marketing');
  await selectOption(label, 'Gấp');
  await expect(page.getByTestId('task-row').first()).toBeVisible();
  await expect(page.getByTestId('task-row').filter({ hasText: 'Chốt nội dung bài đăng Tết' })).toHaveCount(1);
  await selectOption(team, 'Sự kiện cuối năm');
  await expect(label).toContainText('Mọi nhãn');
  await expect(page).not.toHaveURL(/label=/);
});

test('bộ lọc Việc của tôi: giá trị lạ trên URL về mặc định, giá trị có thật được áp dụng', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/?status=other&team=-1&priority=urgent&label=abc&view=unknown&page=0');
  await expect(page.getByTestId('my-tasks-view-list')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('my-tasks-filter-status')).toContainText('Mọi trạng thái');
  await expect(page.getByTestId('my-tasks-filter-team')).toContainText('Mọi nhóm');
  await expect(page.getByTestId('my-tasks-filter-label')).toContainText('Mọi nhãn');
  await expect(page.getByTestId('task-row').filter({ hasText: 'Chốt nội dung bài đăng Tết' })).toBeVisible();
  await page.goto('/#/?team=1&priority=high&label=1&page=abc');
  await expect(page.getByTestId('task-row').first()).toBeVisible();
  await expect(page.getByTestId('task-row').filter({ hasText: 'Chốt nội dung bài đăng Tết' })).toHaveCount(1);
});

test('Tạo việc từ thanh bên: tiêu đề trống báo dưới ô, không gửi request; việc mới giao cho mình hiện trong danh sách', async ({ page }) => {
  await newAccount(page);
  await newWorkspace(page);
  await page.goto('/#/');
  const sidebar = await showSidebar(page);
  await sidebar.getByRole('button', { name: 'Tạo việc' }).click();
  const sheet = page.getByTestId('task-create-sheet');
  await expect(sheet.getByTestId('task-form-title')).toBeVisible();
  const writes = watchWrites(page);
  await sheet.getByTestId('task-form-title').fill('   ');
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet.getByTestId('task-form-title-error')).toHaveText('Tiêu đề không được để trống.');
  await expect(sheet.getByTestId('task-form-title')).toBeFocused();
  expect(writes).toEqual([]);
  const title = uniqueName('Việc từ thanh bên');
  await sheet.getByTestId('task-form-title').fill(title);
  await expect(sheet.getByTestId('task-form-title-error')).toHaveCount(0);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet).toBeHidden();
  expect(writes).toEqual(['POST /api/tasks']);
  await expect(page.getByTestId('task-row').filter({ hasText: title })).toBeVisible();
});
