import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace, selectOption, showSidebar, uniqueName } from '../../../../tests/fixtures/app';

test('mời người chưa có tài khoản đăng ký theo liên kết rồi nhận lời mời và tạo việc nhóm', async ({ baseURL, browser, page }) => {
  const guest = await browser.newPage({ baseURL });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('Clipboard unavailable')) },
    });
  });

  await newAccount(page, 'Chủ nhóm');
  const team = await newWorkspace(page, uniqueName('Nhóm mới'));
  const freshUsername = `mem${Date.now().toString(36)}`;

  await page.goto(`/#/teams/${team.id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  const inviteSheet = page.getByTestId('team-invite-sheet');
  await inviteSheet.getByTestId('team-invite-username').fill(freshUsername);
  await inviteSheet.getByTestId('team-invite-add').click();
  await inviteSheet.getByTestId('team-invite-submit').click();

  await page.getByRole('button', { name: 'Sao chép liên kết đăng ký' }).click();
  const link = page.getByTestId('team-invite-copy-url');
  await expect(link).toHaveValue(/#\/sign-up\?invite=/);

  await guest.goto(await link.inputValue());
  await expect(guest.getByTestId('sign-up-username')).toHaveValue(freshUsername);
  await guest.getByTestId('sign-up-display-name').fill('Người mới nhận việc');
  await guest.getByTestId('sign-up-password').fill('demo123');
  await guest.getByTestId('sign-up-submit').click();
  await expect(guest.getByTestId('my-tasks-title')).toBeVisible();

  await guest.goto('/#/notifications');
  await guest.getByTestId('notifications-row').filter({ hasText: team.name }).click();
  await guest.getByTestId('invitation-sheet').getByTestId('invitation-accept').click();
  await expect(guest.getByTestId('invitation-sheet')).toBeHidden();

  await guest.goto('/#/account');
  await expect(guest.getByTestId('account-team')).toContainText(team.name);

  await guest.goto('/#/');
  const sidebar = await showSidebar(guest);
  await sidebar.getByTestId('sidebar-create-task').click();
  const taskTitle = uniqueName('Việc của người mới');
  const taskSheet = guest.getByTestId('task-create-sheet');
  await selectOption(taskSheet.getByTestId('task-form-team'), team.name);
  await taskSheet.getByTestId('task-form-title').fill(taskTitle);
  await taskSheet.getByTestId('task-form-submit').click();
  await expect(taskSheet).toBeHidden();
  await expect(guest.getByText(taskTitle)).toBeVisible();
  await guest.close();
});
