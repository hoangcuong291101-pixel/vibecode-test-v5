import { registerTeamSettingsSection, registerTeamTab } from '../../core/hooks';
import LabelSettings from './LabelSettings';
import StatusSettings from './StatusSettings';
import { TeamTasksTab } from './TeamTasksTab';

export function registerTaskChecklistTeamWorkspaceFrontend(): void {
  registerTeamTab({
    id: 'tasks',
    label: 'Công việc',
    render: ({ workspace }) => <TeamTasksTab workspace={workspace} />,
  });
  registerTeamSettingsSection({
    id: 'statuses',
    render: ({ workspace }) => <StatusSettings workspace={workspace} />,
  });
  registerTeamSettingsSection({
    id: 'labels',
    render: ({ workspace }) => <LabelSettings workspace={workspace} />,
  });
}

