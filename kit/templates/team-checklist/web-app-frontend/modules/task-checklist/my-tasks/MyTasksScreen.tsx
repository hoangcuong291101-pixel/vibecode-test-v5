// Adapted from greatstack-pm (MIT): src/components/MyTasksSidebar.jsx (time blocks) and the todo template's FilterBar
import { parseOptionalId } from 'backend/contract';
import { X } from 'lucide-react';
import { getMyKanban, getMyTasksDue, getMyTasksList } from '../../../core/api/tasks';
import type { KanbanView, MyTaskGroupKey, MyTasksDue, Page, Task } from '../../../core/api/types';
import EmptyState from '../../../core/components/EmptyState';
import PageTitle from '../../../core/components/PageTitle';
import Pagination from '../../../core/components/Pagination';
import RefreshArea from '../../../core/components/RefreshArea';
import { Button } from '../../../core/components/ui/button';
import { setQuery, useRoute } from '../../../core/router';
import { todayText } from '../components/date-utils';
import TaskCard from '../components/TaskCard';
import { parsePage, parseStatusFilter, TaskListSurface, TaskLoadError, TaskSkeleton } from '../components/TaskStates';
import { useLoader } from '../components/use-loader';
import { DueBlocks } from './DueBlocks';
import { MyTaskFilters, useMyTaskFilterData } from './MyTaskFilters';
import { KanbanBoard } from './KanbanBoard';

// Việc của tôi (#/): only tasks assigned to me, across every team. Filters live in the URL.
export function MyTasksScreen() {
  const { query } = useRoute();
  const status = parseStatusFilter(query.get('status'));
  const mode = query.get('view');
  const view = mode === 'due' || mode === 'kanban' ? mode : 'list';
  const team = parseOptionalId(query.get('team'));
  const label = parseOptionalId(query.get('label'));
  const page = parsePage(query.get('page'));
  const filtered = status !== 'all' || (view !== 'kanban' && team !== undefined) || label !== undefined;

  const filter = { status, team, label };
  const key = JSON.stringify([view, filter, view === 'list' ? page : 0]);
  const result = useLoader<MyTasksDue | Page<Task> | KanbanView>(
    () => view === 'kanban' ? getMyKanban({ team, label }) : view === 'list' ? getMyTasksList({ ...filter, page }) : getMyTasksDue(filter), key,
  );
  const filterData = useMyTaskFilterData();

  const data = result.data;
  // Judge by the shape of the data, not by the view: while the other view loads, the old one stays on screen.
  const dueData = data && 'groups' in data ? data : null;
  const listData = data && 'items' in data ? data : null;
  const kanbanData = data && 'columns' in data && (!result.refreshing || team === undefined || team === data.workspaceId) ? data : null;
  const total = kanbanData ? kanbanData.columns.reduce((sum, column) => sum + column.count, 0) : dueData ? dueData.counts.total : (listData?.total ?? 0);
  const groupCount = (group: MyTaskGroupKey) => dueData?.counts[group] ?? 0;
  const nothingAtAll = data !== undefined && total === 0 && !filtered;

  function clearFilters() {
    setQuery({ status: null, ...(view === 'kanban' ? {} : { team: null }), label: null, page: null }, { replace: true });
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageTitle testPrefix="my-tasks" title="Việc của tôi" count={data ? total : undefined} />
      <p data-test="my-tasks-today" className="text-sm text-muted-foreground">{todayText(dueData?.todayDate)}</p>
      {(!nothingAtAll || Boolean(filterData.teams?.length)) && (
        <div role="group" aria-label="Lọc việc" className="flex flex-wrap items-center gap-2">
          <ViewSwitch view={view} team={kanbanData?.workspaceId ?? team ?? filterData.teams?.[0]?.id} />
          <MyTaskFilters status={status} kanban={view === 'kanban'} label={label} team={view === 'kanban' ? (kanbanData?.workspaceId ?? team ?? filterData.teams?.[0]?.id) : team} teams={filterData.teams ?? []} labels={filterData.labels ?? []} />
          {filtered && (
            <Button data-test="my-tasks-clear-filters" variant="ghost" onClick={clearFilters}>
              <X />
              Xoá bộ lọc
            </Button>
          )}
        </div>
      )}
      {view === 'kanban' && result.refreshing && !kanbanData ? (
        <TaskSkeleton testId="my-tasks-loading" rows={4} />
      ) : result.loading ? (
        result.showSkeleton ? <TaskSkeleton testId="my-tasks-loading" rows={4} /> : null
      ) : result.error ? (
        <TaskLoadError testPrefix="my-tasks" onRetry={result.retry} />
      ) : view === 'kanban' && kanbanData?.workspaceId ? (
        <KanbanBoard data={kanbanData} label={label} />
      ) : nothingAtAll ? (
        <EmptyState testId="my-tasks-empty" title="Chưa có việc nào." hint="Việc giao cho bạn sẽ hiện ở đây." />
      ) : total === 0 ? (
        <EmptyState testId="my-tasks-empty" title="Không có việc nào khớp." action={filtered ? <Button data-test="my-tasks-empty-clear-filters" variant="outline" onClick={clearFilters}>Xoá bộ lọc</Button> : undefined} />
      ) : dueData ? (
        <RefreshArea refreshing={result.refreshing}>
          <DueBlocks data={dueData} status={status} count={groupCount} />
        </RefreshArea>
      ) : listData ? (
        <RefreshArea refreshing={result.refreshing}>
          <TaskListSurface testId="my-tasks-list" label="Danh sách việc">
            {listData.items.map((task) => (
              <TaskCard key={task.id} task={task} showTeam />
            ))}
          </TaskListSurface>
          <Pagination testPrefix="my-tasks" page={listData.page} pageCount={Math.max(1, Math.ceil(listData.total / listData.pageSize))} onPageChange={(next) => setQuery({ page: next })} />
        </RefreshArea>
      ) : null}
    </div>
  );
}

function ViewSwitch({ view, team }: { view: 'due' | 'list' | 'kanban'; team?: number }) {
  const items = [
    { value: 'list', label: 'Danh sách' },
    { value: 'due', label: 'Theo hạn' },
    { value: 'kanban', label: 'Kanban' },
  ] as const;
  return (
    <div role="group" aria-label="Kiểu hiển thị" className="inline-flex h-10 items-center gap-1 rounded-lg bg-muted p-1">
      {items.map((item) => (
        <Button
          key={item.value}
          data-test={`my-tasks-view-${item.value}`}
          variant="ghost"
          size="sm"
          aria-pressed={view === item.value}
          className={view === item.value ? 'bg-card px-4 shadow-sm hover:bg-card' : 'px-4 text-muted-foreground'}
          onClick={() => setQuery({ view: item.value === 'list' ? null : item.value, page: null,
            ...(item.value === 'kanban' ? { team, status: null } : {}) }, { replace: true })}
        >
          {item.label}
        </Button>
      ))}
    </div>
  );
}
