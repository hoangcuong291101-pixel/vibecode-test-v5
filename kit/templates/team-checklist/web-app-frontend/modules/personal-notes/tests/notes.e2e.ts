import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { describeInput, expectFitsViewport, holdRequests, newAccount, watchWrites } from '../../../../tests/fixtures/app';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 120 ký tự.';
const BODY_LONG = 'Nội dung tối đa 5000 ký tự.';
const QUERY_LONG = 'Từ khoá tìm kiếm tối đa 100 ký tự.';

test('U1: ghi chú trống, tạo, tìm ở dạng danh sách, sửa và xoá', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/notes');
  await expect(page.getByTestId('notes-empty')).toContainText('Chưa có ghi chú.');
  await page.getByTestId('notes-create').click();
  const sheet = page.getByTestId('note-sheet');
  await expect(sheet.getByTestId('note-title')).toHaveAttribute('placeholder', 'Ví dụ: Ý tưởng cho buổi họp');
  await expect(sheet.getByTestId('note-body')).toHaveAttribute('placeholder', 'Viết nội dung ghi chú');
  await sheet.getByTestId('note-save').click();
  await expect(sheet.getByTestId('note-title-error')).toHaveText(TITLE_EMPTY);
  await sheet.getByTestId('note-title').fill('Danh sách mua đồ');
  await sheet.getByTestId('note-body').fill('Mua ba cuốn sổ.');
  await sheet.getByTestId('note-save').click();
  await expect(sheet).toBeHidden();
  await page.getByTestId('notes-view-list').click();
  await expect(page.getByTestId('notes-view-list')).toHaveAttribute('aria-current', 'page');
  await page.getByTestId('notes-query').fill('mua đồ');
  await page.getByTestId('notes-search').click();
  const row = page.getByTestId('notes-row');
  await expect(row).toContainText('Danh sách mua đồ');
  await row.click();
  await expect(sheet.getByTestId('note-body')).toHaveAttribute('placeholder', 'Viết nội dung ghi chú');
  await sheet.getByTestId('note-body').fill('Mua bốn cuốn sổ.');
  await sheet.getByTestId('note-save').click();
  await expect(sheet).toBeHidden();
  await expect(row).toContainText('Mua bốn cuốn sổ.');
  await row.click();
  await sheet.getByTestId('note-delete').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xoá', exact: true }).click();
  await expect(page.getByTestId('notes-empty')).toContainText('Không tìm thấy ghi chú.');
  await expectFitsViewport(page);
});

test('lỗi khi tải ghi chú, rồi thử lại', async ({ page }) => {
  await newAccount(page);
  await page.route(/\/api\/notes(?:\?|$)/, (route) => route.abort(), { times: 1 });
  await page.goto('/#/notes');
  await expect(page.getByTestId('notes-error')).toBeVisible();
  await page.getByTestId('notes-retry').click();
  await expect(page.getByTestId('notes-empty')).toBeVisible();
});

async function openNewNote(page: Page) {
  await page.getByTestId('notes-create').click();
  const sheet = page.getByTestId('note-sheet');
  await expect(sheet.getByTestId('note-title')).toBeVisible();
  return sheet;
}

test('thêm ghi chú: mọi dòng sai của Examples dưới đúng ô, focus ô sai, không gửi request; gõ lại xoá lỗi', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/notes');
  const sheet = await openNewNote(page);
  const title = sheet.getByTestId('note-title');
  const body = sheet.getByTestId('note-body');
  const save = sheet.getByTestId('note-save');
  const writes = watchWrites(page);
  for (const [input, message] of [['', TITLE_EMPTY], ['   ', TITLE_EMPTY], ['x'.repeat(121), TITLE_LONG], ['🧪'.repeat(121), TITLE_LONG]]) {
    await test.step(`tiêu đề ${describeInput(input)}`, async () => {
      await title.fill(input);
      await save.click();
      await expect(sheet.getByTestId('note-title-error')).toHaveText(message);
      await expect(title).toBeFocused();
    });
  }
  await title.fill('Hợp lệ');
  await expect(sheet.getByTestId('note-title-error')).toHaveCount(0);
  for (const input of ['x'.repeat(5001), '🧪'.repeat(5001)]) {
    await test.step(`nội dung ${describeInput(input)}`, async () => {
      await body.fill(input);
      await save.click();
      await expect(sheet.getByTestId('note-body-error')).toHaveText(BODY_LONG);
      await expect(body).toBeFocused();
    });
  }
  await test.step('sai cả hai ô', async () => {
    await title.fill('   ');
    await save.click();
    await expect(sheet.getByTestId('note-title-error')).toHaveText(TITLE_EMPTY);
    await expect(sheet.getByTestId('note-body-error')).toHaveText(BODY_LONG);
    await expect(title).toBeFocused();
    await body.pressSequentially('x');
    await expect(sheet.getByTestId('note-body-error')).toHaveCount(0);
    await expect(sheet.getByTestId('note-title-error')).toHaveText(TITLE_EMPTY);
  });
  expect(writes.filter((w) => w.includes('/api/notes'))).toEqual([]);
});

test('ghi chú: giá trị đúng biên được lưu y như nhập, bấm lưu hai lần chỉ một request, sửa cũng vậy', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/notes?view=list');
  const writes = watchWrites(page);
  const rows = [
    { title: ' Sổ ', storedTitle: 'Sổ', body: '' },
    { title: 'x', storedTitle: 'x', body: ' Chữ ' },
    { title: '🧪'.repeat(120), storedTitle: '🧪'.repeat(120), body: '🧪'.repeat(5000) },
  ];
  for (const row of rows) {
    await test.step(`${describeInput(row.title)} / ${describeInput(row.body)}`, async () => {
      writes.length = 0;
      const sheet = await openNewNote(page);
      await sheet.getByTestId('note-title').fill(row.title);
      await sheet.getByTestId('note-body').fill(row.body);
      const release = await holdRequests(page, '**/api/notes');
      await sheet.getByTestId('note-save').dblclick();
      await expect(sheet.getByTestId('note-save')).toHaveText('Đang lưu…');
      release();
      await expect(sheet).toBeHidden();
      await page.unroute('**/api/notes');
      expect(writes.filter((w) => w.includes('/api/notes'))).toEqual(['POST /api/notes']);
    });
  }
  const notes = (await (await page.request.get('/api/notes')).json()) as { items: { id: number; title: string; body: string }[] };
  expect(notes.items.map(({ title, body }) => ({ title, body })).sort((a, b) => a.title.localeCompare(b.title))).toEqual(
    rows.map((row) => ({ title: row.storedTitle, body: row.body })).sort((a, b) => a.title.localeCompare(b.title)),
  );

  const note = notes.items.find((item) => item.title === 'Sổ')!;
  await page.locator(`[data-test="notes-row"][data-id="${note.id}"]`).click();
  const sheet = page.getByTestId('note-sheet');
  await sheet.getByTestId('note-title').fill('🧪'.repeat(121));
  writes.length = 0;
  await sheet.getByTestId('note-save').click();
  await expect(sheet.getByTestId('note-title-error')).toHaveText(TITLE_LONG);
  expect(writes.filter((w) => w.includes('/api/notes'))).toEqual([]);
  await sheet.getByTestId('note-title').fill('Sổ tay');
  const release = await holdRequests(page, `**/api/notes/${note.id}`);
  await sheet.getByTestId('note-save').dblclick();
  release();
  await expect(sheet).toBeHidden();
  expect(writes.filter((w) => w.includes('/api/notes'))).toEqual([`PATCH /api/notes/${note.id}`]);
  await expect(page.locator(`[data-test="notes-row"][data-id="${note.id}"]`)).toContainText('Sổ tay');
});

test('tìm ghi chú: từ khoá quá 100 ký tự báo dưới ô và không đổi URL; 100 emoji, có dấu cách hai đầu và không dấu đều tìm được', async ({ page }) => {
  await newAccount(page);
  for (const title of ['Danh sách mua đồ', '🧪'.repeat(100)]) {
    expect((await page.request.post('/api/notes', { data: { title, body: '' } })).status()).toBe(201);
  }
  await page.goto('/#/notes');
  const query = page.getByTestId('notes-query');
  const rows = page.getByTestId('notes-row');
  await expect(rows).toHaveCount(2);
  for (const input of ['x'.repeat(101), '🧪'.repeat(101)]) {
    await test.step(describeInput(input), async () => {
      await query.fill(input);
      await page.getByTestId('notes-search').click();
      await expect(page.getByTestId('notes-query-error')).toHaveText(QUERY_LONG);
      await expect(query).toBeFocused();
      await expect(page).not.toHaveURL(/q=/);
    });
  }
  await query.pressSequentially('a');
  await expect(page.getByTestId('notes-query-error')).toHaveCount(0);

  await query.fill('🧪'.repeat(100));
  await query.press('Enter');
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/q=/);
  for (const input of [' mua đồ ', 'mua do']) {
    await test.step(describeInput(input), async () => {
      await query.fill(input);
      await page.getByTestId('notes-search').click();
      await expect(query).toHaveValue(input.trim());
      await expect(rows).toHaveCount(1);
      await expect(rows).toContainText('Danh sách mua đồ');
    });
  }
  await query.fill('   ');
  await page.getByTestId('notes-search').click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(rows).toHaveCount(2);
});

test('từ khoá quá dài trên liên kết ghi chú báo lỗi tại ô và không gọi API', async ({ page }) => {
  await newAccount(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/notes') requests.push(request.url());
  });
  await page.goto('/#/notes?q=' + 'x'.repeat(101));
  await expect(page.getByTestId('notes-query-error')).toHaveText(QUERY_LONG);
  await expect(page.getByTestId('notes-error')).toHaveCount(0);
  expect(requests).toEqual([]);
  await page.getByTestId('notes-query').fill('hop le');
  await page.getByTestId('notes-search').click();
  await expect(page.getByTestId('notes-empty')).toHaveText('Không tìm thấy ghi chú.');
  expect(requests).toHaveLength(1);
});
