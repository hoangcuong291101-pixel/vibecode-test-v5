import { searchQuerySchema } from 'backend/contract';
import ErrorText from '../../../core/components/ErrorText';
import { searchTasks } from '../../../core/api/tasks';
import EmptyState from '../../../core/components/EmptyState';
import PageTitle from '../../../core/components/PageTitle';
import Pagination from '../../../core/components/Pagination';
import RefreshArea from '../../../core/components/RefreshArea';
import { setQuery, useRoute } from '../../../core/router';
import TaskCard from '../components/TaskCard';
import { parsePage, parseStatusFilter, StatusFilterSelect, TaskListSurface, TaskLoadError, TaskSkeleton, useStatusFilters } from '../components/TaskStates';
import { useLoader } from '../components/use-loader';

// Tìm kiếm (#/search?q=): tasks I am allowed to see, any team, with or without accents. The box is in the side bar.
export function SearchScreen() {
  const { query } = useRoute();
  const rawQuery = query.get('q') ?? '';
  const checked = searchQuerySchema.safeParse({ q: rawQuery });
  const q = checked.success ? checked.data.q : '';
  const status = parseStatusFilter(query.get('status'));
  const statusOptions = useStatusFilters();
  const page = parsePage(query.get('page'));

  const result = useLoader(() => (q ? searchTasks({ q, status, page }) : Promise.resolve(null)), JSON.stringify([q, status, page]));
  const data = result.data;

  return (
    <div className="flex flex-col gap-4">
      <PageTitle testPrefix="search" title={q ? `Kết quả cho "${q}"` : 'Tìm kiếm'} count={data ? data.total : undefined} />
      {q && <StatusFilterSelect testId="search-filter-status" options={statusOptions} value={status} onChange={(next) => setQuery({ status: next === 'all' ? null : next, page: null }, { replace: true })} />}
      {!checked.success ? (
        <ErrorText testId="search-query-error">{checked.error.issues[0].message}</ErrorText>
      ) : !q ? (
        <EmptyState testId="search-empty" title="Nhập từ khoá để tìm việc." hint="Gõ vào ô tìm kiếm ở thanh bên." />
      ) : result.loading ? (
        result.showSkeleton ? <TaskSkeleton testId="search-loading" rows={5} /> : null
      ) : result.error ? (
        <TaskLoadError testPrefix="search" onRetry={result.retry} />
      ) : data === undefined || data === null || data.items.length === 0 ? (
        <EmptyState testId="search-empty" title="Không tìm thấy việc nào." hint="Thử đổi từ khoá hoặc bộ lọc." />
      ) : (
        <RefreshArea refreshing={result.refreshing}>
          <TaskListSurface testId="search-list" label="Kết quả tìm kiếm">
            {data.items.map((task) => (
              <TaskCard key={task.id} task={task} showTeam />
            ))}
          </TaskListSurface>
          <Pagination testPrefix="search" page={data.page} pageCount={Math.max(1, Math.ceil(data.total / data.pageSize))} onPageChange={(next) => setQuery({ page: next })} />
        </RefreshArea>
      )}
    </div>
  );
}
