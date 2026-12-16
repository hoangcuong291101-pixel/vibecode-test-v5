// Chỗ nối FE của template (mỏng, viết riêng cho từng template).
import { useCallback, useEffect, useState } from 'react';
import { listWorkspaces } from './api/workspaces';
import type { Workspace } from './api/types';
import AppLayout from './layouts/HrAppLayout';
import { useDataChanged } from './lib/refresh';
import { useRoute } from './router';
import { UsersRound } from 'lucide-react';
import { configureAuthBrand } from './hooks';
import { AccountScreen } from '../modules/account/index';
import { AuthGate } from '../modules/auth/index';
import {
  CandidateScreen,
  DashboardScreen,
  JobDetailScreen,
  JobFormScreen,
  JobsListScreen,
  PipelineScreen,
  PublicCareerJobScreen,
  PublicCareersListScreen,
  SettingsScreen,
} from '../modules/recruiting/index';
import { InterviewsScreen } from '../modules/interviews/index';
import { PeopleListScreen, PersonDetailScreen } from '../modules/employees/index';
import { JoinWorkspaceScreen, StartWorkspaceScreen } from '../submodules/team-workspace--recruiting/index';
import type { Role } from './hr-roles';

configureAuthBrand({
  headline: 'Tuyển đúng người, giữ hồ sơ gọn một chỗ',
  icon: UsersRound,
  benefits: [
    { text: 'Đăng tin và nhận CV qua trang tuyển dụng riêng' },
    { text: 'Kéo ứng viên qua từng vòng trên một bảng' },
    { text: 'Phiếu đánh giá cho từng người phỏng vấn' },
    { text: 'Hồ sơ nhân sự, hợp đồng, tài liệu ở một nơi' },
  ],
});

function Shell() {
  const { path, query } = useRoute();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState<number>(() => {
    const saved = Number(localStorage.getItem('hr_active_ws') ?? '0');
    return Number.isFinite(saved) ? saved : 0;
  });

  const loadWorkspaces = useCallback(async () => {
    try {
      const items = await listWorkspaces();
      setWorkspaces(items);
      if (items.length > 0) {
        const match = items.find((w) => w.id === activeId) ?? items[0];
        setActiveId(match.id);
        localStorage.setItem('hr_active_ws', String(match.id));
      }
    } finally {
      setLoaded(true);
    }
  }, [activeId]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);
  useDataChanged(loadWorkspaces);

  if (path.startsWith('/join/')) {
    const code = decodeURIComponent(path.slice('/join/'.length));
    return <JoinWorkspaceScreen code={code} onJoined={loadWorkspaces} />;
  }

  if (!loaded) {
    return <div className="grid min-h-dvh place-items-center bg-page text-sm text-muted-foreground">Đang tải…</div>;
  }

  if (workspaces.length === 0 || path === '/start') {
    return <StartWorkspaceScreen onCreated={loadWorkspaces} />;
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeId) ?? workspaces[0];
  const role = activeWorkspace.role as Role;

  function handleSelectWorkspace(ws: Workspace) {
    setActiveId(ws.id);
    localStorage.setItem('hr_active_ws', String(ws.id));
  }

  function renderScreen() {
    if (path === '/account') return <AccountScreen />;
    if (path === '/jobs/new') return <JobFormScreen workspaceId={activeWorkspace.id} />;
    const jobEditMatch = /^\/jobs\/(\d+)\/edit$/.exec(path);
    if (jobEditMatch) return <JobFormScreen workspaceId={activeWorkspace.id} jobId={Number(jobEditMatch[1])} />;
    const jobDetailMatch = /^\/jobs\/(\d+)$/.exec(path);
    if (jobDetailMatch) return <JobDetailScreen workspaceId={activeWorkspace.id} jobId={Number(jobDetailMatch[1])} role={role} />;
    if (path === '/jobs') return <JobsListScreen workspaceId={activeWorkspace.id} role={role} />;

    const pipelineJobMatch = /^\/pipeline\/(\d+)$/.exec(path);
    if (pipelineJobMatch) {
      return <PipelineScreen workspaceId={activeWorkspace.id} role={role} initialJobId={Number(pipelineJobMatch[1])} />;
    }
    if (path === '/pipeline') return <PipelineScreen workspaceId={activeWorkspace.id} role={role} initialView="board" />;
    if (path === '/candidates') return <PipelineScreen workspaceId={activeWorkspace.id} role={role} initialView="list" />;

    const candMatch = /^\/candidates\/(\d+)$/.exec(path);
    if (candMatch) {
      return (
        <CandidateScreen
          workspaceId={activeWorkspace.id}
          workspaceName={activeWorkspace.name}
          role={role}
          candidateId={Number(candMatch[1])}
          initialAppId={query.get('app') ? Number(query.get('app')) : undefined}
          initialTab={query.get('tab') ?? undefined}
        />
      );
    }

    if (path === '/interviews') return <InterviewsScreen workspaceId={activeWorkspace.id} role={role} />;

    const personMatch = /^\/people\/(\d+)$/.exec(path);
    if (personMatch) return <PersonDetailScreen workspaceId={activeWorkspace.id} employeeId={Number(personMatch[1])} role={role} />;
    if (path === '/people') return <PeopleListScreen workspaceId={activeWorkspace.id} role={role} />;

    if (path === '/settings' || path.startsWith('/settings/')) {
      const tab = path.startsWith('/settings/') ? path.slice('/settings/'.length) : undefined;
      return <SettingsScreen workspaceId={activeWorkspace.id} role={role} initialTab={tab} />;
    }

    return <DashboardScreen workspaceId={activeWorkspace.id} role={role} />;
  }

  return (
    <AppLayout
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
      onSelectWorkspace={handleSelectWorkspace}
    >
      <div key={path} className="animate-page-in">
        {renderScreen()}
      </div>
    </AppLayout>
  );
}

export default function App() {
  const { path } = useRoute();

  // Public careers pages do not require authentication
  const careerJobMatch = /^\/careers\/([^/]+)\/(\d+)$/.exec(path);
  if (careerJobMatch) {
    return <PublicCareerJobScreen slug={decodeURIComponent(careerJobMatch[1])} jobId={Number(careerJobMatch[2])} />;
  }
  const careerMatch = /^\/careers\/([^/]+)$/.exec(path);
  if (careerMatch) {
    return <PublicCareersListScreen slug={decodeURIComponent(careerMatch[1])} />;
  }

  return (
    <AuthGate>
      <Shell />
    </AuthGate>
  );
}
