import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace, selectOption, showSidebar, uniqueName } from '../../../../tests/fixtures/app';
import { newTask } from './task-helpers';

test('mời thành viên qua UI, chấp nhận lời mời rồi thấy nhóm và tạo việc nhóm', async ({ baseURL, browser, page }) => {
  const memberPage = await browser.newPage({ baseURL });
  const member = await newAccount(memberPage, 'Thành viên nhận việc');
  await newAccount(page, 'Chủ nhóm mời');
  const team = await newWorkspace(page, uniqueName('Nhóm chung'));

  await page.goto(`/#/teams/${team.id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  const inviteSheet = page.getByTestId('team-invite-sheet');
  await inviteSheet.getByTestId('team-invite-username').fill(member.username);
  await inviteSheet.getByTestId('team-invite-username').press('Enter');
  await expect(inviteSheet.getByTestId('team-invite-person')).toHaveCount(1);
  await inviteSheet.getByTestId('team-invite-submit').click();
  await expect(inviteSheet).toBeHidden();

  await memberPage.goto('/#/notifications');
  const row = memberPage.getByTestId('notifications-row').filter({ hasText: team.name });
  await expect(row).toBeVisible();
  await row.click();

  const invitationSheet = memberPage.getByTestId('invitation-sheet');
  await expect(invitationSheet.getByTestId('invitation-team')).toHaveText(team.name);
  await invitationSheet.getByTestId('invitation-accept').click();
  await expect(invitationSheet).toBeHidden();

  await memberPage.goto('/#/account');
  await expect(memberPage.getByTestId('account-team')).toContainText(team.name);

  // Chủ nhóm giao việc cho thành viên mới vào nhóm -> thành viên thấy ngay ở Việc của tôi.
  const membersRes = await page.request.get('/api/workspace/members', { headers: { 'X-Workspace-Id': String(team.id) } });
  const membersData = (await membersRes.json()) as { items: { userId: number; username: string }[] };
  const memberId = membersData.items.find((item) => item.username === member.username)!.userId;
  const assignedTitle = uniqueName('Việc được giao');
  await newTask(page, team.id, { title: assignedTitle, assigneeId: memberId });

  await memberPage.goto('/#/');
  await expect(memberPage.getByText(assignedTitle)).toBeVisible();

  const sidebar = await showSidebar(memberPage);
  await sidebar.getByTestId('sidebar-create-task').click();
  const taskTitle = uniqueName('Việc tự tạo');
  const taskSheet = memberPage.getByTestId('task-create-sheet');
  await selectOption(taskSheet.getByTestId('task-form-team'), team.name);
  await taskSheet.getByTestId('task-form-title').fill(taskTitle);
  await taskSheet.getByTestId('task-form-submit').click();
  await expect(taskSheet).toBeHidden();
  await expect(memberPage.getByText(taskTitle)).toBeVisible();
  await memberPage.close();
});
