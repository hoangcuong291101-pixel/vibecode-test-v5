import { expect, test } from '@playwright/test';

test('nhóm chọn trạng thái mặc định ở đầu mục Trạng thái', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.goto(`/#/teams/${id}?tab=settings`);
  await expect(page.getByTestId('team-settings-left').getByTestId('team-settings-delete-team')).toBeVisible();
  const right = page.getByTestId('team-settings-right');
  await right.getByTestId('team-status-add').click();
  const sheet = page.getByTestId('status-sheet');
  await expect(sheet.getByTestId('status-complete')).toHaveCount(0);
  await sheet.getByTestId('status-name').fill('Chờ kiểm tra');
  await sheet.getByTestId('status-submit').click();
  await expect(sheet).toBeHidden();
  await right.getByTestId('team-status-default').click();
  await page.getByRole('option', { name: 'Chờ kiểm tra', exact: true }).click();
  await expect(right.getByTestId('team-status-default')).toContainText('Chờ kiểm tra');
  await expect.poll(async () => {
    const response = await page.request.get('/api/workspace/statuses', { headers: { 'X-Workspace-Id': String(id) } });
    return (await response.json()).items.find((status: { isDefault: boolean }) => status.isDefault)?.name;
  }).toBe('Chờ kiểm tra');
});
import type { Page } from '@playwright/test';
import { describeInput, holdRequests, newAccount, newWorkspace, signIn, watchWrites } from "../../../../tests/fixtures/app";

test('chủ nhóm sửa tên, thêm nhãn và xoá nhóm có xác nhận', async ({ page }) => {
  await newAccount(page);
  const { id, name } = await newWorkspace(page);
  const updated = `${name} mới`;
  await page.goto(`/#/teams/${id}?tab=settings`);
  await page.getByTestId('team-settings-name').fill(updated);
  await page.getByTestId('team-settings-save').click();
  await expect(page.getByTestId('team-title')).toContainText(updated);
  await page.getByTestId('team-settings-add-label').click();
  const label = page.getByRole('dialog', { name: 'Thêm nhãn' });
  await label.getByRole('textbox', { name: 'Tên nhãn' }).fill('Khách thử');
  await label.getByTestId('label-submit').click();
  await expect(page.getByText('Khách thử', { exact: true })).toBeVisible();
  await page.getByTestId('team-settings-delete-team').click();
  const confirmation = page.getByRole('alertdialog', { name: `Xoá nhóm ${updated}?` });
  const remove = confirmation.getByRole('button', { name: 'Xoá vĩnh viễn' });
  await expect(remove).toBeDisabled();
  await confirmation.getByRole('textbox').fill(updated);
  await remove.click();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
});

test('quản lý xem thông tin và quản lý nhãn, chỉ chủ nhóm được sửa hoặc xoá nhóm', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/teams/2?tab=settings');
  await expect(page.getByText('Thông tin nhóm', { exact: true })).toBeVisible();
  await expect(page.getByTestId('team-settings-add-label')).toBeVisible();
  await expect(page.getByTestId('team-settings-name')).toHaveCount(0);
  await expect(page.getByTestId('team-settings-delete-team')).toHaveCount(0);
});

const teamNameRows: [string, string][] = [
  ['', 'Tên nhóm không được để trống.'],
  ['   ', 'Tên nhóm không được để trống.'],
  ['x'.repeat(61), 'Tên nhóm tối đa 60 ký tự.'],
  ['🌱'.repeat(61), 'Tên nhóm tối đa 60 ký tự.'],
];

test('thông tin nhóm: mọi dòng sai của Examples dưới ô tên, không gửi request; tên ở biên và màu đầu, cuối được lưu', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.goto(`/#/teams/${id}?tab=settings`);
  const form = page.getByTestId('team-settings-form');
  const name = form.getByTestId('team-settings-name');
  await expect(form.getByTestId('team-settings-color-option')).toHaveCount(8);
  const writes = watchWrites(page);
  for (const [input, message] of teamNameRows) {
    await test.step(describeInput(input), async () => {
      await name.fill(input);
      await form.getByTestId('team-settings-save').click();
      await expect(form.getByTestId('team-settings-name-error')).toHaveText(message);
      await expect(name).toBeFocused();
    });
  }
  await name.pressSequentially('a');
  await expect(form.getByTestId('team-settings-name-error')).toHaveCount(0);
  expect(writes).toEqual([]);

  const rows = [
    { input: ' A ', stored: 'A', color: 'gray' },
    { input: '🌱'.repeat(60), stored: '🌱'.repeat(60), color: 'purple' },
  ];
  for (const { input, stored, color } of rows) {
    await test.step(`${describeInput(input)} ${color}`, async () => {
      writes.length = 0;
      await name.fill(input);
      await form.locator(`[data-test="team-settings-color-option"][data-id="${color}"]`).click();
      const release = await holdRequests(page, '**/api/workspace');
      await form.getByTestId('team-settings-save').dblclick();
      await expect(form.getByTestId('team-settings-save')).toHaveText('Đang lưu…');
      release();
      await expect(page.getByTestId('team-title')).toContainText(stored);
      await expect(name).toHaveValue(stored);
      expect(writes).toEqual(['PATCH /api/workspace']);
      const team = await (await page.request.get('/api/workspace', { headers: { 'X-Workspace-Id': String(id) } })).json();
      expect(team).toMatchObject({ name: stored, color });
    });
  }
});

test('xoá nhóm: tên gõ lại sai báo lỗi dưới ô, nút xoá bị khoá, không gửi request', async ({ page }) => {
  await newAccount(page);
  const { id, name } = await newWorkspace(page);
  await page.goto(`/#/teams/${id}?tab=settings`);
  await page.getByTestId('team-settings-delete-team').click();
  const dialog = page.getByTestId('team-delete-dialog');
  const field = dialog.getByTestId('team-delete-name');
  const submit = dialog.getByTestId('team-delete-submit');
  const writes = watchWrites(page);
  for (const input of ['Nhóm khác', `${name} `, ` ${name}`, name.toUpperCase()]) {
    await test.step(describeInput(input), async () => {
      await field.fill(input);
      await expect(submit).toBeDisabled();
      await field.press('Enter');
      await field.blur();
      await expect(dialog.getByTestId('team-delete-name-error')).toHaveText('Tên nhóm nhập lại không khớp.');
      await field.pressSequentially('x');
      await expect(dialog.getByTestId('team-delete-name-error')).toHaveCount(0);
    });
  }
  expect(writes).toEqual([]);
  await dialog.getByTestId('team-delete-cancel').click();
  await expect(dialog).toBeHidden();
  const stillThere = await page.request.get('/api/workspace', { headers: { 'X-Workspace-Id': String(id) } });
  expect(stillThere.status()).toBe(200);

  await page.getByTestId('team-settings-delete-team').click();
  await expect(field).toHaveValue('');
  await field.fill(name);
  const release = await holdRequests(page, '**/api/workspace');
  await submit.dblclick();
  await expect(submit).toHaveText('Đang xoá…');
  release();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
  expect(writes).toEqual(['DELETE /api/workspace']);
});

async function openLabelSheet(page: Page) {
  await page.getByTestId('team-settings-add-label').click();
  return page.getByTestId('label-sheet');
}

test('nhãn: mọi dòng sai của Examples dưới ô tên, không gửi request; tên ở biên và màu đầu, cuối được nhận', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  await page.goto(`/#/teams/${id}?tab=settings`);
  const sheet = await openLabelSheet(page);
  const name = sheet.getByTestId('label-name');
  await expect(sheet.getByTestId('label-color-option')).toHaveCount(8);
  const writes = watchWrites(page);
  const rows: [string, string][] = [
    ['', 'Tên nhãn không được để trống.'],
    ['   ', 'Tên nhãn không được để trống.'],
    ['x'.repeat(31), 'Tên nhãn tối đa 30 ký tự.'],
    ['🌱'.repeat(31), 'Tên nhãn tối đa 30 ký tự.'],
  ];
  for (const [input, message] of rows) {
    await test.step(describeInput(input), async () => {
      await name.fill(input);
      await sheet.getByTestId('label-submit').click();
      await expect(sheet.getByTestId('label-name-error')).toHaveText(message);
      await expect(name).toBeFocused();
      await expect(sheet.getByTestId('label-color-error')).toHaveCount(0);
    });
  }
  await name.pressSequentially('a');
  await expect(sheet.getByTestId('label-name-error')).toHaveCount(0);
  expect(writes).toEqual([]);
  await name.fill('');
  await sheet.getByTestId('label-cancel').click();
  await expect(sheet).toBeHidden();

  for (const { input, stored, color } of [
    { input: ' A ', stored: 'A', color: 'gray' },
    { input: '🌱'.repeat(30), stored: '🌱'.repeat(30), color: 'purple' },
  ]) {
    await test.step(`${describeInput(input)} ${color}`, async () => {
      writes.length = 0;
      const opened = await openLabelSheet(page);
      await opened.getByTestId('label-name').fill(input);
      await opened.locator(`[data-test="label-color-option"][data-id="${color}"]`).click();
      const release = await holdRequests(page, '**/api/labels');
      await opened.getByTestId('label-submit').dblclick();
      await expect(opened.getByTestId('label-submit')).toHaveText('Đang lưu…');
      release();
      await expect(opened).toBeHidden();
      await expect(page.getByTestId('team-settings-label-row').filter({ hasText: stored })).toHaveCount(1);
      expect(writes).toEqual(['POST /api/labels']);
    });
  }
  const labels = (await (await page.request.get('/api/labels', { headers: { 'X-Workspace-Id': String(id) } })).json()).items;
  expect(labels).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'A', color: 'gray' }),
    expect.objectContaining({ name: '🌱'.repeat(30), color: 'purple' }),
  ]));
});

test('nhãn: tên trùng (khác hoa thường, dấu) dưới ô tên, đủ 50 nhãn báo ở cuối form', async ({ page }) => {
  await newAccount(page);
  const { id } = await newWorkspace(page);
  const headers = { 'X-Workspace-Id': String(id) };
  expect((await page.request.post('/api/labels', { headers, data: { name: 'gap', color: 'red' } })).status()).toBe(201);
  await page.goto(`/#/teams/${id}?tab=settings`);
  const writes = watchWrites(page);
  let sheet = await openLabelSheet(page);
  await sheet.getByTestId('label-name').fill(' GẤP ');
  await sheet.getByTestId('label-submit').click();
  await expect(sheet.getByTestId('label-name-error')).toHaveText('Đã có nhãn tên này.');
  await expect(sheet.getByTestId('label-name')).toBeFocused();
  await sheet.getByTestId('label-name').pressSequentially('x');
  await expect(sheet.getByTestId('label-name-error')).toHaveCount(0);
  expect(writes).toEqual(['POST /api/labels']);

  await test.step('sửa nhãn thành tên trùng', async () => {
    expect((await page.request.post('/api/labels', { headers, data: { name: 'Khác', color: 'blue' } })).status()).toBe(201);
    await sheet.getByTestId('label-name').fill('');
    await sheet.getByTestId('label-cancel').click();
    await page.reload();
    await page.getByTestId('team-settings-label-row').filter({ hasText: 'Khác' }).getByTestId('team-settings-label-edit').click();
    sheet = page.getByTestId('label-sheet');
    await sheet.getByTestId('label-name').fill('GAP');
    await sheet.getByTestId('label-submit').click();
    await expect(sheet.getByTestId('label-name-error')).toHaveText('Đã có nhãn tên này.');
    await sheet.getByTestId('label-name').fill('Khác');
    await sheet.getByTestId('label-cancel').click();
    await expect(sheet).toBeHidden();
  });

  await test.step('nhãn thứ 51', async () => {
    for (let index = 3; index <= 50; index += 1) {
      expect((await page.request.post('/api/labels', { headers, data: { name: `Nhãn ${index}`, color: 'gray' } })).status()).toBe(201);
    }
    await page.reload();
    sheet = await openLabelSheet(page);
    await sheet.getByTestId('label-name').fill('Nhãn 51');
    await sheet.getByTestId('label-submit').click();
    await expect(sheet.getByTestId('label-error')).toHaveText('Nhóm đã có tối đa 50 nhãn.');
    await expect(sheet.getByTestId('label-name-error')).toHaveCount(0);
  });
});
