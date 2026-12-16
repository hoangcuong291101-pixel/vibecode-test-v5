import { listLabels } from '../../../core/api/tasks';
import { listWorkspaces } from '../../../core/api/workspaces';
import type { Label, TaskStatusFilter, Workspace } from '../../../core/api/types';
import OptionSelect from '../../../core/components/OptionSelect';
import TeamSwatch from '../../../core/components/TeamSwatch';
import { setQuery } from '../../../core/router';
import { StatusFilterSelect, useStatusFilters } from '../components/TaskStates';
import { useLoader } from '../components/use-loader';

type LabelWithTeam = Label & { teamId: number; teamName: string };

// My teams (for the team select) and every label of those teams (for the label filter).
export function useMyTaskFilterData() {
  const result = useLoader(async () => {
    const teams = await listWorkspaces();
    const lists = await Promise.all(teams.map((team) => listLabels(team.id).catch(() => [] as Label[])));
    const labels: LabelWithTeam[] = teams.flatMap((team, index) => lists[index].map((label) => ({ ...label, teamId: team.id, teamName: team.name })));
    return { teams, labels };
  }, 'my-task-filters');
  return { teams: result.data?.teams, labels: result.data?.labels };
}

type MyTaskFiltersProps = {
  status: TaskStatusFilter;
  kanban: boolean;
  label: number | undefined;
  team: number | undefined;
  teams: Workspace[];
  labels: LabelWithTeam[];
};

// Status, team and label selects on one row. All write to the URL query.
export function MyTaskFilters({ status, kanban, label, team, teams, labels }: MyTaskFiltersProps) {
  const visible = team === undefined ? labels : labels.filter((item) => item.teamId === team);
  const teamOptions = [
    ...(kanban ? [] : [{ value: 'all', label: 'Mọi nhóm' }]),
    ...teams.map((item) => ({ value: String(item.id), label: item.name, icon: <TeamSwatch color={item.color} /> })),
  ];
  const labelOptions = [
    { value: 'all', label: 'Mọi nhãn' },
    ...visible.map((item) => ({ value: String(item.id), label: team === undefined ? `${item.name} (${item.teamName})` : item.name })),
  ];
  const statusOptions = useStatusFilters(team);
  return (
    <>
      {!kanban && <StatusFilterSelect options={statusOptions} testId="my-tasks-filter-status" value={status} onChange={(next) => setQuery({ status: next === 'all' ? null : next, page: null }, { replace: true })} />}
      <OptionSelect
        value={team !== undefined && teams.some((item) => item.id === team) ? String(team) : 'all'}
        options={teamOptions}
        onValueChange={(value) => setQuery({ team: value === 'all' ? null : value, label: null, status: null, page: null }, { replace: true })}
        testId="my-tasks-filter-team"
        label="Lọc theo nhóm"
        triggerClassName="w-44"
      />
      <OptionSelect
        value={label !== undefined && visible.some((item) => item.id === label) ? String(label) : 'all'}
        options={labelOptions}
        onValueChange={(value) => setQuery({ label: value === 'all' ? null : value, page: null }, { replace: true })}
        testId="my-tasks-filter-label"
        label="Lọc theo nhãn"
        triggerClassName="w-48"
      />
    </>
  );
}
