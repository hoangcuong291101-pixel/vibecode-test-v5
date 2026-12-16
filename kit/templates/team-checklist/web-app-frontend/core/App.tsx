// Chỗ nối FE của template (mỏng, viết riêng cho từng template).
import { parseOptionalId } from 'backend/contract';
import { useEffect, useState } from 'react';
import { CheckSquare } from 'lucide-react';
import { configureAuthBrand } from './hooks';
import SidebarLayout from './layouts/SidebarLayout';
import { emitDataChanged } from './lib/refresh';
import { closeTask, matchTeamPath, navigate, useRoute } from './router';

import { AuthGate } from '../modules/auth/index';
import { AccountScreen } from '../modules/account/index';
import { TeamScreen } from '../modules/team-workspace/index';
import { NotificationsScreen } from '../modules/notifications/index';
import { NotesScreen } from '../modules/personal-notes/index';
import { MyTasksScreen, SearchScreen, TaskCreateSheet, TaskDetailSheet } from '../modules/task-checklist/index';

import { registerTaskChecklistTeamWorkspaceFrontend } from '../submodules/task-checklist--team-workspace/index';
import { registerTaskChecklistNotificationsFrontend } from '../submodules/task-checklist--notifications/index';

configureAuthBrand({
  headline: 'Giao việc rõ ràng, theo dõi tiến độ cả nhóm.',
  icon: CheckSquare,
  benefits: [
    { text: 'Phân công việc và hạn chót cho từng thành viên' },
    { text: 'Bảng Kanban và danh sách việc của tôi' },
    { text: 'Bình luận kèm ảnh và thông báo tức thì' },
  ],
});

registerTaskChecklistTeamWorkspaceFrontend();
registerTaskChecklistNotificationsFrontend();

function NotificationsRedirect() {
  useEffect(() => navigate('/notifications', undefined, true), []);
  return null;
}

function screenFor(path: string) {
  const teamId = matchTeamPath(path);
  if (teamId !== null) return <TeamScreen key={teamId} workspaceId={teamId} />;
  if (path === '/notes') return <NotesScreen />;
  if (path === '/invitations') return <NotificationsRedirect />;
  if (path === '/notifications') return <NotificationsScreen />;
  if (path === '/search') return <SearchScreen />;
  if (path === '/account') return <AccountScreen />;
  return <MyTasksScreen />;
}

function CurrentScreen() {
  const { path } = useRoute();
  return (
    <div key={path} className="animate-page-in">
      {screenFor(path)}
    </div>
  );
}

function Shell() {
  const { path, query } = useRoute();
  const [createOpen, setCreateOpen] = useState(false);
  const taskId = parseOptionalId(query.get('task')) ?? null;
  const workspaceId = parseOptionalId(query.get('ws')) ?? null;
  const teamId = matchTeamPath(path);

  return (
    <>
      <SidebarLayout onQuickAdd={() => setCreateOpen(true)}>
        <CurrentScreen />
      </SidebarLayout>
      <TaskCreateSheet open={createOpen} onOpenChange={setCreateOpen} defaultWorkspaceId={teamId ?? undefined} />
      <TaskDetailSheet taskId={taskId} workspaceId={workspaceId} onClose={closeTask} onChanged={emitDataChanged} />
    </>
  );
}

export default function App() {
  return (
    <AuthGate>
      <Shell />
    </AuthGate>
  );
}

