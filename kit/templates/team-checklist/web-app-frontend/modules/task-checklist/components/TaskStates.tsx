import { RefreshCw } from 'lucide-react';
import { Button } from '../../../core/components/ui/button';
import { Skeleton } from '../../../core/components/ui/skeleton';
import type { TaskStatusFilter } from '../../../core/api/types';
import OptionSelect from '../../../core/components/OptionSelect';
import type { Option } from '../../../core/components/OptionSelect';
import { listStatuses } from '../../../core/api/tasks';
import { listWorkspaces } from '../../../core/api/workspaces';
import { parseOptionalId } from 'backend/contract';
import { useLoader } from '../../../core/hooks/use-loader';

// Loading placeholder: a few grey blocks in the shape of task cards.
export function TaskSkeleton({ rows = 3, testId }: { rows?: number; testId?: string }) {
  return (
    <div data-test={testId} aria-busy="true" aria-label="Đang tải" className="flex flex-col gap-4 py-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-ui border border-border px-3 py-3">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-9 w-36" />
        </div>
      ))}
    </div>
  );
}

export function TaskLoadError({ message = 'Không tải được danh sách việc.', onRetry, testPrefix }: { message?: string; onRetry: () => void; testPrefix?: string }) {
  return (
    <div data-test={testPrefix && `${testPrefix}-error`} role="alert" className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="text-destructive">{message}</p>
      <Button data-test={testPrefix && `${testPrefix}-retry`} variant="outline" onClick={onRetry}>
        <RefreshCw />
        Thử lại
      </Button>
    </div>
  );
}

export function useStatusFilters(team?: number) {
  return useLoader(async () => {
    if (team !== undefined) return (await listStatuses(team)).map(status => ({ value: String(status.id), label: status.name }));
    const workspaces = await listWorkspaces();
    const perTeam = await Promise.all(workspaces.map(async workspace => (await listStatuses(workspace.id)).map(status => ({
      value: String(status.id), label: `${status.name} (${workspace.name})`,
    }))));
    return perTeam.flat();
  }, `status-filter-${team ?? 'all'}`).data ?? [];
}

export function StatusFilterSelect({ value, onChange, testId, options }: { value: TaskStatusFilter; onChange: (value: TaskStatusFilter) => void; testId?: string; options: Option<string>[] }) {
  return <OptionSelect testId={testId} value={options.some(option => option.value === value) ? value : 'all'}
    options={[{ value: 'all', label: 'Mọi trạng thái' }, ...options]} onValueChange={onChange} label="Lọc theo trạng thái" triggerClassName="w-44" />;
}

export function parseStatusFilter(raw: string | null) {
  return parseOptionalId(raw) === undefined ? 'all' : String(raw);
}
export { parsePage } from 'backend/contract';

// Cards of one list, stacked with a small gap.
export function TaskListSurface({ children, label, testId }: { children: React.ReactNode; label: string; testId?: string }) {
  return (
    <section data-test={testId} aria-label={label} className="enter-list flex flex-col gap-2">
      {children}
    </section>
  );
}
