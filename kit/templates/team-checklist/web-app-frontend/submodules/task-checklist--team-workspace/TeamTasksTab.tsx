import { parseOptionalId, searchQuerySchema } from 'backend/contract';
import ErrorText from '../../core/components/ErrorText';
// Adapted from greatstack-pm (MIT): src/components/ProjectTasks.jsx; filter bar after the todo template's FilterBar
import { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { listLabels, listTasks } from '../../core/api/tasks';
import type { TaskListQuery } from '../../core/api/tasks';
import { listMembers } from '../../core/api/workspaces';
import type { Workspace } from '../../core/api/types';
import EmptyState from '../../core/components/EmptyState';
import OptionSelect from '../../core/components/OptionSelect';
import type { Option } from '../../core/components/OptionSelect';
import Pagination from '../../core/components/Pagination';
import RefreshArea from '../../core/components/RefreshArea';
import { Button } from '../../core/components/ui/button';
import { Input } from '../../core/components/ui/input';
import { setQuery, useRoute } from '../../core/router';
import { TaskCreateSheet } from '../../modules/task-checklist/index';
import { TaskCard } from '../../modules/task-checklist/index';
import { parsePage, parseStatusFilter, StatusFilterSelect, TaskListSurface, TaskLoadError, TaskSkeleton, useStatusFilters } from '../../modules/task-checklist/index';
import { useLoader } from '../../core/hooks/use-loader';

type Sort = NonNullable<TaskListQuery['sort']>;
const DUE_OPTIONS: Option<string>[] = [
  { value: 'all', label: 'Mọi hạn' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'today', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'none', label: 'Không có hạn' },
];
const SORT_OPTIONS: Option<string>[] = [
  { value: 'due', label: 'Sắp xếp: Hạn chót' },
  { value: 'newest', label: 'Sắp xếp: Mới nhất' },
];

// Tab "Danh sách việc" of the team page: every task of the team, any status. Filters, search and sort live in the URL.
export function TeamTasksTab({ workspace }: { workspace: Workspace }) {
  const { query } = useRoute();
  const status = parseStatusFilter(query.get('status'));
  const statusOptions = useStatusFilters(workspace.id);
  const assigneeParam = query.get('assignee');
  const dueParam = query.get('due');
  const labelParam = query.get('label');
  const sortParam = query.get('sort');
  const page = parsePage(query.get('page'));
  const rawQuery = query.get('q') ?? '';
  const checkedQuery = searchQuerySchema.safeParse({ q: rawQuery });
  const q = checkedQuery.success ? checkedQuery.data.q : '';

  const assigneeId = parseOptionalId(assigneeParam);
  const assignee = assigneeParam === 'none' ? 'none' : assigneeId === undefined ? 'all' : String(assigneeId);
  const due = dueParam === 'overdue' || dueParam === 'today' || dueParam === 'week' || dueParam === 'none' ? dueParam : 'all';
  const labelId = parseOptionalId(labelParam);
  const label = labelId === undefined ? 'all' : String(labelId);
  const sort: Sort = sortParam === 'newest' ? sortParam : 'due';
  const filtered = status !== 'all' || assignee !== 'all' || due !== 'all' || label !== 'all' || q !== '' || sort !== 'due';

  // The search box keeps its own text and writes to the URL after a short pause.
  const [text, setText] = useState(rawQuery);
  const [queryError, setQueryError] = useState<string>();
  const urlQueryError = !checkedQuery.success && text === rawQuery ? checkedQuery.error.issues[0].message : undefined;
  const searchError = queryError ?? urlQueryError;
  useEffect(() => {
    setText(rawQuery);
    setQueryError(undefined);
  }, [rawQuery]);
  useEffect(() => {
    if (text === rawQuery) return;
    const timer = window.setTimeout(() => {
      const checked = searchQuerySchema.safeParse({ q: text });
      if (!checked.success) {
        setQueryError(checked.error.issues[0].message);
        return;
      }
      if (checked.data.q !== q || rawQuery !== q) setQuery({ q: checked.data.q || null, page: null }, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text, q, rawQuery]);

  const [creating, setCreating] = useState(false);

  const choices = useLoader(
    async () => {
      const [members, labels] = await Promise.all([listMembers(workspace.id), listLabels(workspace.id)]);
      return { members, labels };
    },
    `choices-${workspace.id}`,
  );

  const request: TaskListQuery = {
    q: q || undefined,
    status,
    assignee: assigneeParam === 'me' || assigneeParam === 'none' ? assigneeParam : assigneeId,
    due: due === 'all' ? undefined : due,
    label: labelId,
    sort,
    page,
  };
  const result = useLoader(() => checkedQuery.success ? listTasks(workspace.id, request) : Promise.resolve(null), JSON.stringify([workspace.id, request, checkedQuery.success]));
  const data = result.data;

  const assigneeOptions: Option<string>[] = [
    { value: 'all', label: 'Mọi người làm' },
    { value: 'none', label: 'Chưa giao' },
    ...(choices.data?.members ?? []).map((item) => ({ value: String(item.userId), label: item.isMe ? `${item.displayName} (Tôi)` : item.displayName })),
  ];
  const labelOptions: Option<string>[] = [{ value: 'all', label: 'Mọi nhãn' }, ...(choices.data?.labels ?? []).map((item) => ({ value: String(item.id), label: item.name }))];

  const pick = (name: string) => (value: string) => setQuery({ [name]: value === 'all' ? null : value, page: null }, { replace: true });

  function clearFilters() {
    setText('');
    setQueryError(undefined);
    setQuery({ q: null, status: null, assignee: null, due: null, label: null, sort: null, page: null }, { replace: true });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" aria-hidden="true" />
          <Input data-test="team-tasks-query" type="search" value={text} placeholder="Tìm việc trong nhóm" aria-label="Tìm việc trong nhóm" autoComplete="off" className="pl-9" aria-invalid={Boolean(searchError) || undefined} aria-describedby={searchError ? "team-tasks-query-error" : undefined} onChange={(event) => { setText(event.target.value); setQueryError(undefined); }} />
          {searchError && <ErrorText id="team-tasks-query-error" testId="team-tasks-query-error" variant="field">{searchError}</ErrorText>}
        </div>
        <StatusFilterSelect testId="team-tasks-filter-status" options={statusOptions} value={status} onChange={(next) => setQuery({ status: next === 'all' ? null : next, page: null }, { replace: true })} />
        <Button data-test="team-tasks-create" className="sm:ml-auto" onClick={() => setCreating(true)}>
          <Plus />
          Tạo việc
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OptionSelect testId="team-tasks-filter-assignee" value={assignee} options={assigneeOptions} onValueChange={pick('assignee')} label="Người làm" triggerClassName="w-48" />
        <OptionSelect testId="team-tasks-filter-due" value={due} options={DUE_OPTIONS} onValueChange={pick('due')} label="Hạn" triggerClassName="w-40" />
        <OptionSelect testId="team-tasks-filter-label" value={label} options={labelOptions} onValueChange={pick('label')} label="Nhãn" triggerClassName="w-40" />
        <OptionSelect testId="team-tasks-sort" value={sort} options={SORT_OPTIONS} onValueChange={(value) => setQuery({ sort: value === 'due' ? null : value, page: null }, { replace: true })} label="Sắp xếp" triggerClassName="w-52" />
        {filtered && (
          <Button data-test="team-tasks-clear-filters" variant="ghost" onClick={clearFilters}>
            <X />
            Xoá bộ lọc
          </Button>
        )}
      </div>
      {!checkedQuery.success ? null : result.loading ? (
        result.showSkeleton ? <TaskSkeleton testId="team-tasks-loading" rows={4} /> : null
      ) : result.error ? (
        <TaskLoadError testPrefix="team-tasks" onRetry={result.retry} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState testId="team-tasks-empty" title={filtered ? 'Không tìm thấy việc nào.' : 'Nhóm chưa có việc.'} hint={filtered ? 'Thử đổi từ khoá hoặc bộ lọc.' : undefined} />
      ) : (
        <RefreshArea refreshing={result.refreshing}>
          <TaskListSurface testId="team-tasks-list" label="Danh sách việc của nhóm">
            {data.items.map((task) => (
              <TaskCard key={task.id} task={task} showAssignee />
            ))}
          </TaskListSurface>
          <Pagination testPrefix="team-tasks" page={data.page} pageCount={Math.max(1, Math.ceil(data.total / data.pageSize))} onPageChange={(next) => setQuery({ page: next })} />
        </RefreshArea>
      )}
      <TaskCreateSheet open={creating} onOpenChange={setCreating} defaultWorkspaceId={workspace.id} />
    </div>
  );
}
