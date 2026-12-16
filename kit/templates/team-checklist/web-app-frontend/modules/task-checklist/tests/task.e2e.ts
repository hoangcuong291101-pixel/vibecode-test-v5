import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  addMember,
  describeInput,
  holdRequests,
  inWorkspace,
  newAccount,
  newWorkspace,
  selectOption,
  signIn,
  uniqueName,
  watchWrites,
} from '../../../../tests/fixtures/app';
import { getTask, newLabel, newTask } from './task-helpers';
import { canvasImage, emptyImage, paddedPng, pdfAsPng, svgImage, testGif, testImage, truncatedPng } from '../../../../tests/fixtures/image';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 200 ký tự.';
const DESCRIPTION_LONG = 'Mô tả tối đa 5000 ký tự.';
const DUE_INVALID = 'Hạn chót không hợp lệ.';
const SUBTASK_EMPTY = 'Tên việc con không được để trống.';
const SUBTASK_LONG = 'Tên việc con tối đa 200 ký tự.';
const SUBTASKS_FULL = 'Mỗi việc có tối đa 50 việc con.';

async function openCreate(page: Page, workspaceId: number) {
  await page.goto(`/#/teams/${workspaceId}`);
  await page.getByTestId('team-tasks-create').click();
  const sheet = page.getByTestId('task-create-sheet');
  await expect(sheet.getByTestId('task-form-title')).toBeVisible();
  return sheet;
}

async function openEdit(page: Page, workspaceId: number, taskId: number) {
  await page.goto(`/#/?task=${taskId}&ws=${workspaceId}`);
  const sheet = page.getByTestId('task-edit-sheet');
  await expect(sheet.getByTestId('task-form-title')).not.toHaveValue('');
  return sheet;
}

// Submits with a double click while the write is held, then checks the busy label; returns the created/updated task id.
async function submitOnce(page: Page, sheet: Locator, url: string | RegExp, busyLabel: string) {
  const release = await holdRequests(page, url);
  const response = page.waitForResponse((item) => item.request().method() !== 'GET' && new URL(item.url()).pathname.startsWith('/api/tasks'));
  await sheet.getByTestId('task-form-submit').dblclick();
  await expect(sheet.getByTestId('task-form-submit')).toHaveText(busyLabel);
  release();
  const body = (await (await response).json()) as { id: number };
  await expect(sheet).toBeHidden();
  await page.unroute(url);
  return body.id;
}

test('U2: tạo việc kèm việc con, sửa và đổi trạng thái rồi xoá', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.request.post('/api/workspace/statuses', { headers: { 'X-Workspace-Id': String(id) }, data: { name: 'Đã xong', color: 'green' } });
  const create = await openCreate(page, id);
  await expect(create.getByTestId('task-form-title')).toHaveAttribute('placeholder', 'Ví dụ: Gửi báo giá cho khách');
  await expect(create.getByTestId('task-form-description')).toHaveAttribute('placeholder', 'Thêm chi tiết về công việc');
  await create.getByTestId('task-form-submit').click();
  await expect(create.getByTestId('task-form-title-error')).toHaveText(TITLE_EMPTY);
  await expect(create.getByTestId('task-form-status')).toHaveCount(0);
  await create.getByTestId('task-form-title').fill('Việc kiểm thử giao diện');
  await expect(create.getByTestId('task-form-title-error')).toHaveCount(0);
  await create.getByTestId('task-form-description').fill('Đối chiếu màn hình với sketch.');
  await create.getByRole('button', { name: 'Ngày mai' }).click();
  await expect(create.getByTestId('task-form-due-date')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await create.getByRole('button', { name: 'Xoá hạn' }).click();
  await expect(create.getByTestId('task-form-due-date')).toHaveValue('');
  await create.getByRole('textbox', { name: 'Tên việc con mới' }).fill('Kiểm tiêu đề');
  await create.getByRole('button', { name: 'Thêm việc con' }).click();
  await create.getByTestId('task-form-submit').click();
  await expect(create).toBeHidden();
  const card = page.getByTestId('task-row').filter({ hasText: 'Việc kiểm thử giao diện' });
  await expect(card).toContainText('0/1');
  await card.getByTestId('task-edit').click();
  const edit = page.getByTestId('task-edit-sheet');
  await expect(edit.getByTestId('task-form-description')).toHaveAttribute('placeholder', 'Thêm chi tiết về công việc');
  await expect(edit.getByTestId('task-form-submit')).toBeDisabled();
  await edit.getByRole('checkbox', { name: 'Xong: Kiểm tiêu đề' }).click();
  await expect(edit.getByRole('checkbox', { name: 'Xong: Kiểm tiêu đề' })).toBeChecked();
  await edit.getByTestId('task-form-title').fill('Việc đã sửa');
  await edit.getByTestId('task-form-submit').click();
  await expect(edit).toBeHidden();
  const updated = page.getByTestId('task-row').filter({ hasText: 'Việc đã sửa' });
  await selectOption(updated.getByTestId('task-status'), 'Đã xong');
  await expect(updated.getByTestId('task-status')).toContainText('Đã xong');
  await updated.getByTestId('task-delete').click();
  await page.getByRole('alertdialog', { name: 'Xoá việc này?' }).getByRole('button', { name: 'Xoá việc' }).click();
  await expect(updated).toHaveCount(0);
});

test('deep link tải lại sheet và hỏi khi bỏ thay đổi', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/?task=1&ws=1');
  const edit = page.getByTestId('task-edit-sheet');
  await expect(edit.getByTestId('task-form-title')).toHaveValue('Chốt nội dung bài đăng Tết');
  await page.reload();
  await expect(edit.getByTestId('task-form-title')).toHaveValue('Chốt nội dung bài đăng Tết');
  await edit.getByTestId('task-form-title').fill('Đang sửa');
  await page.keyboard.press('Escape');
  const discard = page.getByRole('alertdialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await discard.getByRole('button', { name: 'Tiếp tục sửa' }).click();
  await expect(edit.getByTestId('task-form-title')).toHaveValue('Đang sửa');
  await page.keyboard.press('Escape');
  await discard.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(edit).toBeHidden();
  await expect(page).not.toHaveURL(/task=/);
});

test('tạo việc: mọi dòng sai của Examples hiện đúng câu dưới đúng ô, focus ô sai, không gửi request', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const sheet = await openCreate(page, id);
  const title = sheet.getByTestId('task-form-title');
  const description = sheet.getByTestId('task-form-description');
  const due = sheet.getByTestId('task-form-due-date');
  const submit = sheet.getByTestId('task-form-submit');
  const writes = watchWrites(page);

  for (const [input, message] of [['', TITLE_EMPTY], ['   ', TITLE_EMPTY], ['x'.repeat(201), TITLE_LONG], ['🌱'.repeat(201), TITLE_LONG]]) {
    await test.step(`tiêu đề ${describeInput(input)}`, async () => {
      await title.fill(input);
      await submit.click();
      await expect(sheet.getByTestId('task-form-title-error')).toHaveText(message);
      await expect(title).toBeFocused();
    });
  }
  await title.fill('Việc hợp lệ');
  await expect(sheet.getByTestId('task-form-title-error')).toHaveCount(0);

  for (const input of ['x'.repeat(5001), '🌱'.repeat(5001)]) {
    await test.step(`mô tả ${describeInput(input)}`, async () => {
      await description.fill(input);
      await submit.click();
      await expect(sheet.getByTestId('task-form-description-error')).toHaveText(DESCRIPTION_LONG);
      await expect(description).toBeFocused();
    });
  }
  await description.fill('');
  await expect(sheet.getByTestId('task-form-description-error')).toHaveCount(0);

  // Only real calendar days can be typed into the date field; out-of-range years can.
  for (const input of ['1999-12-31', '2101-01-01']) {
    await test.step(`hạn ${input}`, async () => {
      await due.fill(input);
      await submit.click();
      await expect(sheet.getByTestId('task-form-due-date-error')).toHaveText(DUE_INVALID);
      await expect(due).toBeFocused();
    });
  }

  await test.step('sai nhiều ô: lỗi đầu tiên của từng ô, focus ô đầu, gõ lại chỉ xoá lỗi ô đó', async () => {
    await title.fill('   ');
    await description.fill('x'.repeat(5001));
    await due.fill('1999-12-31');
    await submit.click();
    await expect(sheet.getByTestId('task-form-title-error')).toHaveText(TITLE_EMPTY);
    await expect(sheet.getByTestId('task-form-description-error')).toHaveText(DESCRIPTION_LONG);
    await expect(sheet.getByTestId('task-form-due-date-error')).toHaveText(DUE_INVALID);
    await expect(title).toBeFocused();
    await title.pressSequentially('A');
    await expect(sheet.getByTestId('task-form-title-error')).toHaveCount(0);
    await expect(sheet.getByTestId('task-form-description-error')).toHaveText(DESCRIPTION_LONG);
    await sheet.getByTestId('task-form-due-clear').click();
    await expect(sheet.getByTestId('task-form-due-date-error')).toHaveCount(0);
    await submit.click();
    await expect(description).toBeFocused();
  });
  expect(writes).toEqual([]);
});

test('tạo việc: giá trị đúng biên được nhận, bấm tạo hai lần chỉ gửi một request', async ({ page }) => {
  const me = await newAccount(page);
  const { id } = await newWorkspace(page);
  const member = await addMember(page, id, 'Trần Biên');
  const rows = [
    { title: ' A ', stored: 'A', description: '', due: '2000-01-01', assignee: 'Chưa giao', assigneeId: null },
    { title: '🌱'.repeat(200), stored: '🌱'.repeat(200), description: '🌱'.repeat(5000), due: '2100-12-31', assignee: `${me.displayName} (Tôi)`, assigneeId: 'me' },
    { title: 'Năm nhuận', stored: 'Năm nhuận', description: '  Ghi chú  ', due: '2028-02-29', assignee: member.displayName, assigneeId: member.userId },
  ];
  const writes = watchWrites(page);
  for (const row of rows) {
    await test.step(`${describeInput(row.title)} ${row.due}`, async () => {
      writes.length = 0;
      const sheet = await openCreate(page, id);
      await sheet.getByTestId('task-form-title').fill(row.title);
      await sheet.getByTestId('task-form-description').fill(row.description);
      await sheet.getByTestId('task-form-due-date').fill(row.due);
      await selectOption(sheet.getByTestId('task-form-assignee'), row.assignee);
      const taskId = await submitOnce(page, sheet, '**/api/tasks', 'Đang tạo…');
      expect(writes).toEqual(['POST /api/tasks']);
      const stored = await getTask(page, id, taskId);
      expect(stored).toMatchObject({ title: row.stored, description: row.description.trim(), dueDate: row.due, taskStatus: { name: 'Chưa bắt đầu' } });
      if (row.assigneeId === 'me') expect(stored.assigneeId).not.toBeNull();
      else expect(stored.assigneeId).toBe(row.assigneeId);
    });
  }
});

test('nhãn trên việc: chọn 10 được, nhãn thứ 11 báo lỗi dưới ô nhãn và không gửi request', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const labels = [];
  for (let index = 1; index <= 11; index++) labels.push(await newLabel(page, id, `Nhãn ${index}`));
  const sheet = await openCreate(page, id);
  await sheet.getByTestId('task-form-title').fill('Việc nhiều nhãn');
  const chips = sheet.getByTestId('task-form-label');
  await expect(chips).toHaveCount(11);
  for (let index = 0; index < 11; index++) await chips.nth(index).click();
  const writes = watchWrites(page);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveText('Mỗi việc gắn tối đa 10 nhãn.');
  await expect(chips.first()).toBeFocused();
  expect(writes).toEqual([]);
  const dropped = Number(await chips.nth(10).getAttribute('data-id'));
  await chips.nth(10).click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveCount(0);
  const taskId = await submitOnce(page, sheet, '**/api/tasks', 'Đang tạo…');
  expect(writes).toEqual(['POST /api/tasks']);
  const stored = await getTask(page, id, taskId);
  expect(stored.labels.map((label) => label.id).sort((a, b) => a - b)).toEqual(labels.map((label) => label.id).filter((labelId) => labelId !== dropped).sort((a, b) => a - b));
});

test('việc con khi tạo: dòng sai báo ở subtasks-error, đổi tên sai giữ ô mở; 50 việc con được, thứ 51 bị chặn', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const sheet = await openCreate(page, id);
  const input = sheet.getByTestId('subtasks-input');
  const writes = watchWrites(page);
  const invalid: [string, string][] = [['', SUBTASK_EMPTY], ['   ', SUBTASK_EMPTY], ['x'.repeat(201), SUBTASK_LONG], ['🌱'.repeat(201), SUBTASK_LONG]];
  for (const [value, message] of invalid) {
    await test.step(`thêm ${describeInput(value)} bằng Enter và nút +`, async () => {
      await input.fill(value);
      await input.press('Enter');
      await expect(sheet.getByTestId('subtasks-error')).toHaveText(message);
      await expect(input).toBeFocused();
      await input.pressSequentially('a');
      await expect(sheet.getByTestId('subtasks-error')).toHaveCount(0);
      await input.fill(value);
      await sheet.getByTestId('subtasks-add').click();
      await expect(sheet.getByTestId('subtasks-error')).toHaveText(message);
    });
  }
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(0);

  await input.fill(' A ');
  await input.press('Enter');
  await expect(sheet.getByTestId('subtasks-row')).toHaveText('A');
  await expect(input).toHaveValue('');
  await input.fill('🌱'.repeat(200));
  await sheet.getByTestId('subtasks-add').click();
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(2);

  const first = sheet.getByTestId('subtasks-row').first();
  for (const [value, message] of invalid.slice(1)) {
    await test.step(`đổi tên thành ${describeInput(value)}`, async () => {
      await first.getByTestId('subtasks-edit').click();
      const edit = first.getByTestId('subtasks-edit-input');
      await edit.fill(value);
      await edit.press('Enter');
      await expect(first.getByTestId('subtasks-row-error')).toHaveText(message);
      await expect(edit).toBeVisible();
      await edit.pressSequentially('b');
      await expect(first.getByTestId('subtasks-row-error')).toHaveCount(0);
      await edit.press('Escape');
    });
  }
  await first.getByTestId('subtasks-edit').click();
  await first.getByTestId('subtasks-edit-input').fill(' Đã đổi ');
  await first.getByTestId('subtasks-edit-input').press('Enter');
  await expect(first.getByTestId('subtasks-edit')).toHaveText('Đã đổi');

  for (let index = 3; index <= 50; index++) {
    await input.fill(`Bước ${index}`);
    await input.press('Enter');
  }
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(50);
  await input.fill('Bước 51');
  await input.press('Enter');
  await expect(sheet.getByTestId('subtasks-error')).toHaveText(SUBTASKS_FULL);
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(50);
  expect(writes).toEqual([]);

  await sheet.getByTestId('task-form-title').fill('Việc 50 bước');
  const taskId = await submitOnce(page, sheet, '**/api/tasks', 'Đang tạo…');
  expect(writes).toEqual(['POST /api/tasks']);
  const stored = await getTask(page, id, taskId);
  expect(stored.subtasks).toHaveLength(50);
  expect(stored.subtasks.slice(0, 2).map((item) => item.title)).toEqual(['Đã đổi', '🌱'.repeat(200)]);
});

test('việc con khi sửa: dòng sai không gửi request, đúng lưu một request, lỗi giới hạn của server dưới ô', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const task = await newTask(page, id, { title: 'Việc 48 bước', subtasks: Array.from({ length: 48 }, (_, index) => ({ title: `Bước ${index + 1}` })) });
  const sheet = await openEdit(page, id, task.id);
  const input = sheet.getByTestId('subtasks-input');
  const writes = watchWrites(page);
  for (const [value, message] of [['', SUBTASK_EMPTY], ['   ', SUBTASK_EMPTY], ['x'.repeat(201), SUBTASK_LONG], ['🌱'.repeat(201), SUBTASK_LONG]]) {
    await test.step(`thêm ${describeInput(value)}`, async () => {
      await input.fill(value);
      await input.press('Enter');
      await expect(sheet.getByTestId('subtasks-error')).toHaveText(message);
    });
  }
  const first = sheet.getByTestId('subtasks-row').first();
  for (const [value, message] of [['   ', SUBTASK_EMPTY], ['🌱'.repeat(201), SUBTASK_LONG]]) {
    await test.step(`đổi tên thành ${describeInput(value)}`, async () => {
      await first.getByTestId('subtasks-edit').click();
      await first.getByTestId('subtasks-edit-input').fill(value);
      await first.getByTestId('subtasks-edit-input').press('Enter');
      await expect(first.getByTestId('subtasks-row-error')).toHaveText(message);
      await expect(first.getByTestId('subtasks-edit-input')).toBeVisible();
      await first.getByTestId('subtasks-edit-input').press('Escape');
    });
  }
  expect(writes).toEqual([]);

  await first.getByTestId('subtasks-edit').click();
  await first.getByTestId('subtasks-edit-input').fill(' A ');
  await first.getByTestId('subtasks-edit-input').press('Enter');
  await expect(first.getByTestId('subtasks-edit')).toHaveText('A');
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toMatch(/^PATCH \/api\/subtasks\/\d+$/);

  writes.length = 0;
  const release = await holdRequests(page, `**/api/tasks/${task.id}/subtasks`);
  await input.fill('🌱'.repeat(200));
  await input.press('Enter');
  await input.press('Enter');
  release();
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(49);
  expect(writes).toEqual([`POST /api/tasks/${task.id}/subtasks`]);

  // Someone else adds the 50th subtask meanwhile: the server refuses ours and the message stays under the field.
  const other = await page.request.post(`/api/tasks/${task.id}/subtasks`, { headers: inWorkspace(id), data: { title: 'Bước của người khác' } });
  expect(other.status()).toBe(201);
  await input.fill('Bước thêm');
  await input.press('Enter');
  await expect(sheet.getByTestId('subtasks-error')).toHaveText(SUBTASKS_FULL);
  await expect(input).toHaveValue('Bước thêm');

  await page.reload();
  await expect(sheet.getByTestId('subtasks-row')).toHaveCount(50);
  writes.length = 0;
  await input.fill('Bước 51');
  await input.press('Enter');
  await expect(sheet.getByTestId('subtasks-error')).toHaveText(SUBTASKS_FULL);
  expect(writes).toEqual([]);
});

test('lỗi server: người làm rời nhóm và nhãn bị xoá hiện dưới đúng ô; lỗi khác là toast', async ({ page }) => {
  const me = await newAccount(page);
  const { id } = await newWorkspace(page);
  const member = await addMember(page, id, 'Người sắp rời');
  const label = await newLabel(page, id, 'Sắp xoá');
  const sheet = await openCreate(page, id);
  await sheet.getByTestId('task-form-title').fill('Việc lỗi server');
  await selectOption(sheet.getByTestId('task-form-assignee'), member.displayName);
  await sheet.locator(`[data-test="task-form-label"][data-id="${label.id}"]`).click();
  expect((await page.request.delete(`/api/workspace/members/${member.userId}`, { headers: inWorkspace(id) })).ok()).toBeTruthy();
  const writes = watchWrites(page);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet.getByTestId('task-form-assignee-error')).toHaveText('Người được giao không còn ở trong nhóm.');
  expect(writes).toEqual(['POST /api/tasks']);
  await selectOption(sheet.getByTestId('task-form-assignee'), `${me.displayName} (Tôi)`);
  await expect(sheet.getByTestId('task-form-assignee-error')).toHaveCount(0);

  expect((await page.request.delete(`/api/labels/${label.id}`, { headers: inWorkspace(id) })).ok()).toBeTruthy();
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveText('Nhãn không hợp lệ.');
  await sheet.locator(`[data-test="task-form-label"][data-id="${label.id}"]`).click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveCount(0);

  await page.route('**/api/tasks', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()), { times: 1 });
  await sheet.getByTestId('task-form-submit').click();
  await expect(page.getByText('Không kết nối được máy chủ. Hãy thử lại.')).toBeVisible();
  await expect(sheet.getByTestId('task-form-title')).toHaveValue('Việc lỗi server');
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet).toBeHidden();
});

test('tạo việc chặn nhãn đã biến mất ngay khi danh sách nhóm được làm mới', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const label = await newLabel(page, id, 'Nhãn đã xoá');
  const sheet = await openCreate(page, id);
  await sheet.getByTestId('task-form-title').fill('Việc có nhãn cũ');
  await sheet.locator(`[data-test="task-form-label"][data-id="${label.id}"]`).click();
  expect((await page.request.delete(`/api/labels/${label.id}`, { headers: inWorkspace(id) })).ok()).toBeTruthy();
  await page.evaluate(() => window.dispatchEvent(new Event('team-checklist:data-changed')));
  const remove = sheet.getByTestId('task-form-remove-unavailable-labels');
  await expect(remove).toBeVisible();
  const writes = watchWrites(page);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveText('Nhãn không hợp lệ.');
  expect(writes).toEqual([]);
  await remove.click();
  await expect(sheet.getByTestId('task-form-label-error')).toHaveCount(0);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet).toBeHidden();
  expect(writes).toEqual(['POST /api/tasks']);
});

test('sửa việc: dòng sai dưới đúng ô, không gửi request; đổi trạng thái và lưu hai lần chỉ một request', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.request.post('/api/workspace/statuses', { headers: { 'X-Workspace-Id': String(id) }, data: { name: 'Đang thực hiện', color: 'blue' } });
  const task = await newTask(page, id, { title: 'Việc cần sửa' });
  const sheet = await openEdit(page, id, task.id);
  const title = sheet.getByTestId('task-form-title');
  const submit = sheet.getByTestId('task-form-submit');
  const writes = watchWrites(page);
  for (const [input, message] of [['', TITLE_EMPTY], ['   ', TITLE_EMPTY], ['🌱'.repeat(201), TITLE_LONG]]) {
    await test.step(`tiêu đề ${describeInput(input)}`, async () => {
      await title.fill(input);
      await submit.click();
      await expect(sheet.getByTestId('task-form-title-error')).toHaveText(message);
      await expect(title).toBeFocused();
    });
  }
  await sheet.getByTestId('task-form-description').fill('🌱'.repeat(5001));
  await sheet.getByTestId('task-form-due-date').fill('2101-01-01');
  await submit.click();
  await expect(sheet.getByTestId('task-form-title-error')).toHaveText(TITLE_LONG);
  await expect(sheet.getByTestId('task-form-description-error')).toHaveText(DESCRIPTION_LONG);
  await expect(sheet.getByTestId('task-form-due-date-error')).toHaveText(DUE_INVALID);
  await expect(title).toBeFocused();
  expect(writes).toEqual([]);

  await title.fill('🌱'.repeat(200));
  await sheet.getByTestId('task-form-description').fill('🌱'.repeat(5000));
  await sheet.getByTestId('task-form-due-date').fill('2028-02-29');
  await expect(sheet.getByTestId('task-form-due-date-error')).toHaveCount(0);
  await selectOption(sheet.getByTestId('task-form-status'), 'Đang thực hiện');
  await submitOnce(page, sheet, `**/api/tasks/${task.id}`, 'Đang lưu…');
  expect(writes).toEqual([`PATCH /api/tasks/${task.id}`]);
  expect(await getTask(page, id, task.id)).toMatchObject({ title: '🌱'.repeat(200), description: '🌱'.repeat(5000), dueDate: '2028-02-29', taskStatus: { name: 'Đang thực hiện' } });
});

async function commentSetup(page: Page) {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const task = await newTask(page, id, { title: uniqueName('Việc bình luận') });
  const sheet = await openEdit(page, id, task.id);
  await expect(sheet.getByTestId('comments-loading')).toHaveCount(0);
  return { id, task, sheet };
}

function commentWrites(writes: string[]) {
  return writes.filter((item) => /\/comments/.test(item));
}

test('bình luận: chữ trống hoặc quá dài báo dưới ô và không gửi; 1 ký tự, 2000 emoji, chữ nhiều dòng và ảnh không chữ được gửi', async ({ page }) => {
  const { task, sheet } = await commentSetup(page);
  const input = sheet.getByTestId('comments-input');
  const submit = sheet.getByTestId('comments-submit');
  const writes = watchWrites(page);
  for (const [value, message] of [['', 'Nhập bình luận hoặc gắn ảnh.'], ['   ', 'Nhập bình luận hoặc gắn ảnh.'], ['🧪'.repeat(2001), 'Bình luận tối đa 2000 ký tự.']]) {
    await test.step(describeInput(value), async () => {
      await input.fill(value);
      await submit.click();
      await expect(sheet.getByTestId('comments-error')).toHaveText(message);
      await expect(input).toBeFocused();
    });
  }
  await input.pressSequentially('a');
  await expect(sheet.getByTestId('comments-error')).toHaveCount(0);

  await test.step('2001 ký tự kèm một ảnh vẫn bị chặn', async () => {
    await input.fill('x'.repeat(2001));
    await sheet.getByTestId('comment-image-input').setInputFiles(testImage);
    await expect(sheet.getByTestId('comment-image-preview')).toHaveCount(1);
    await submit.click();
    await expect(sheet.getByTestId('comments-error')).toHaveText('Bình luận tối đa 2000 ký tự.');
  });
  expect(commentWrites(writes)).toEqual([]);

  const rows = sheet.getByTestId('comments-row');
  await test.step('chỉ có ảnh, không chữ', async () => {
    await input.fill('');
    const release = await holdRequests(page, `**/api/tasks/${task.id}/comments`);
    await submit.dblclick();
    await expect(submit).toHaveText('Đang gửi…');
    release();
    await expect(rows).toHaveCount(1);
    await expect(rows.first().getByTestId('comments-view-image')).toHaveCount(1);
    expect(commentWrites(writes)).toEqual([`POST /api/tasks/${task.id}/comments`]);
  });
  for (const [value, shown] of [['  Á  ', 'Á'], ['🧪'.repeat(2000), '🧪'.repeat(2000)], ['  <b>Lan</b>\nĐã gửi  ', '<b>Lan</b>\nĐã gửi']]) {
    await test.step(describeInput(value), async () => {
      const count = await rows.count();
      await input.fill(value);
      await submit.click();
      await expect(rows).toHaveCount(count + 1);
      await expect(rows.last().getByTestId('comments-body')).toHaveText(shown, { useInnerText: true });
      await expect(input).toHaveValue('');
    });
  }
  await expect(rows.last().getByTestId('comments-body').locator('b')).toHaveCount(0);
});

test('bình luận: lỗi chữ và lỗi ảnh nằm cạnh ô của mình; lỗi giới hạn của server giữ bản nháp', async ({ page }) => {
  const { sheet } = await commentSetup(page);
  const input = sheet.getByTestId('comments-input');
  const writes = watchWrites(page);
  await input.fill('🧪'.repeat(2001));
  await sheet.getByTestId('comment-image-input').setInputFiles(svgImage);
  await expect(sheet.getByTestId('comment-image-error')).toHaveText('Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.');
  await sheet.getByTestId('comments-submit').click();
  await expect(sheet.getByTestId('comments-error')).toHaveText('Bình luận tối đa 2000 ký tự.');
  await expect(sheet.getByTestId('comment-image-error')).toHaveText('Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.');
  expect(writes).toEqual([]);

  await page.route('**/api/tasks/*/comments', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Việc này đã có tối đa 500 bình luận.' }) })
      : route.continue(),
  );
  await input.fill('Bản nháp cần giữ');
  await sheet.getByTestId('comments-submit').click();
  await expect(sheet.getByTestId('comments-submit-error')).toHaveText('Việc này đã có tối đa 500 bình luận.');
  await expect(input).toHaveValue('Bản nháp cần giữ');
});

test('ảnh bình luận: tệp hỏng, sai kiểu, quá 5 MB và ảnh thứ năm bị chặn trước khi tải lên; các kiểu ảnh và đúng 5 MB được nhận', async ({ page }) => {
  const { sheet } = await commentSetup(page);
  const picker = sheet.getByTestId('comment-image-input');
  const error = sheet.getByTestId('comment-image-error');
  const previews = sheet.getByTestId('comment-image-preview');
  const writes = watchWrites(page);
  const refused = [
    { file: emptyImage, message: 'Vui lòng chọn một tệp.' },
    { file: svgImage, message: 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.' },
    { file: pdfAsPng, message: 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.' },
    { file: truncatedPng, message: 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.' },
    { file: paddedPng(5 * 1024 * 1024 + 1), message: 'Ảnh tối đa 5 MB.' },
  ];
  for (const { file, message } of refused) {
    await test.step(`${file.name} (${file.buffer.length} byte)`, async () => {
      await picker.setInputFiles(file);
      await expect(error).toHaveText(message);
      await expect(sheet.getByTestId('comment-image-add')).toBeFocused();
    });
  }
  expect(writes).toEqual([]);

  await picker.setInputFiles(paddedPng(5 * 1024 * 1024, 'dung-5mb.png'));
  await expect(error).toHaveCount(0);
  await expect(previews).toHaveCount(1);
  await picker.setInputFiles([testGif, await canvasImage(page, 'image/jpeg'), await canvasImage(page, 'image/webp')]);
  await expect(previews).toHaveCount(4);
  expect(writes).toEqual(Array(4).fill('POST /api/uploads'));

  await picker.setInputFiles(testImage);
  await expect(error).toHaveText('Mỗi bình luận tối đa 4 ảnh.');
  await expect(previews).toHaveCount(4);
  expect(writes).toHaveLength(4);

  await sheet.getByTestId('comment-image-remove').first().click();
  await expect(error).toHaveCount(0);
  await expect(previews).toHaveCount(3);
});

test('sửa bình luận: trống hoặc quá dài báo dưới ô, không gửi; gõ lại xoá lỗi; lưu hai lần chỉ một request', async ({ page }) => {
  const { id, task, sheet } = await commentSetup(page);
  const created = await page.request.post(`/api/tasks/${task.id}/comments`, { headers: inWorkspace(id), data: { body: 'Bình luận gốc' } });
  expect(created.status()).toBe(201);
  const { id: commentId } = (await created.json()) as { id: number };
  await page.reload();
  const row = sheet.getByTestId('comments-row');
  await row.getByTestId('comments-menu').click();
  await page.getByTestId('comments-edit').click();
  const input = row.getByTestId('comments-edit-input');
  const writes = watchWrites(page);
  for (const [value, message] of [['', 'Bình luận không được để trống.'], ['   ', 'Bình luận không được để trống.'], ['🧪'.repeat(2001), 'Bình luận tối đa 2000 ký tự.']]) {
    await test.step(describeInput(value), async () => {
      await input.fill(value);
      await row.getByTestId('comments-edit-save').click();
      await expect(row.getByTestId('comments-edit-error')).toHaveText(message);
      await expect(input).toBeFocused();
    });
  }
  await input.pressSequentially('x');
  await expect(row.getByTestId('comments-edit-error')).toHaveCount(0);
  expect(writes).toEqual([]);

  // Esc cancels the edit only: the sheet stays open and nothing is sent.
  await input.press('Escape');
  await expect(row.getByTestId('comments-edit-input')).toHaveCount(0);
  await expect(row.getByTestId('comments-body')).toHaveText('Bình luận gốc');
  await expect(sheet).toBeVisible();
  expect(writes).toEqual([]);
  await row.getByTestId('comments-menu').click();
  await page.getByTestId('comments-edit').click();

  await input.fill('🧪'.repeat(2000));
  const release = await holdRequests(page, `**/api/comments/${commentId}`);
  await row.getByTestId('comments-edit-save').dblclick();
  await expect(row.getByTestId('comments-edit-save')).toHaveText('Đang lưu…');
  release();
  await expect(row.getByTestId('comments-body')).toHaveText('🧪'.repeat(2000));
  await expect(row).toContainText('(đã sửa)');
  expect(writes).toEqual([`PATCH /api/comments/${commentId}`]);
});

test('gửi bình luận kèm ảnh và mở ảnh lớn', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/?task=1&ws=1');
  const edit = page.getByTestId('task-edit-sheet');
  await edit.getByRole('textbox', { name: 'Viết bình luận' }).fill(uniqueName('Bình luận kiểm thử'));
  await edit.locator('input[type=file]').setInputFiles(testImage);
  await expect(edit.getByTestId('comment-image-preview')).toHaveCount(1);
  await edit.getByRole('button', { name: 'Gửi', exact: true }).click();
  await edit.getByRole('button', { name: 'Xem ảnh anh-kiem-thu.png' }).last().click();
  const lightbox = page.getByTestId('image-lightbox');
  await expect(lightbox.getByRole('img', { name: 'anh-kiem-thu.png' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lightbox).toBeHidden();
  await expect(edit).toBeVisible();
});
