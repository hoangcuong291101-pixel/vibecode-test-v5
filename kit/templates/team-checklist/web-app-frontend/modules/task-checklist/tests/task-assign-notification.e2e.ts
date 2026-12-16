import { expect, test } from '@playwright/test';
import { addMember, newAccount, newWorkspace, selectOption, signIn, uniqueName } from '../../../../tests/fixtures/app';

test('giao việc trên giao diện nhóm tạo thông báo cho người được giao và mở đúng việc', async ({ baseURL, browser, page }) => {
  await newAccount(page, 'Chủ nhóm A');
  const team = await newWorkspace(page);
  const member = await addMember(page, team.id, 'Thành viên B');

  const taskTitle = uniqueName('Việc giao');
  await page.goto(`/#/teams/${team.id}`);
  await page.getByTestId('team-tasks-create').click();
  const sheet = page.getByTestId('task-create-sheet');
  await sheet.getByTestId('task-form-title').fill(taskTitle);
  await selectOption(sheet.getByTestId('task-form-assignee'), member.displayName);
  await sheet.getByTestId('task-form-submit').click();
  await expect(sheet).toBeHidden();

  const memberPage = await browser.newPage({ baseURL });
  await signIn(memberPage, member.username);
  await memberPage.goto('/#/notifications');
  const row = memberPage.getByTestId('notifications-row').filter({ hasText: taskTitle });
  await expect(row).toBeVisible();
  await expect(row.getByTestId('notifications-unread')).toBeVisible();
  await row.click();

  const editSheet = memberPage.getByTestId('task-edit-sheet');
  await expect(editSheet).toBeVisible();
  await expect(editSheet.getByTestId('task-form-title')).toHaveValue(taskTitle);
  await memberPage.close();
});
