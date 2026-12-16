import type { ReactNode } from 'react';
import type { MyTaskGroupKey, MyTasksDue, TaskStatusFilter } from '../../../core/api/types';
import { cn } from '../../../core/lib/utils';
import TaskCard from '../components/TaskCard';

const BLOCKS: { key: MyTaskGroupKey; title: string; wide: boolean }[] = [
  { key: 'overdue', title: 'Quá hạn', wide: true },
  { key: 'today', title: 'Hôm nay', wide: true },
  { key: 'tomorrow', title: 'Ngày mai', wide: false },
  { key: 'thisWeek', title: 'Tuần này', wide: false },
  { key: 'later', title: 'Sau này', wide: false },
  { key: 'noDate', title: 'Không có hạn', wide: false },
  { key: 'done', title: 'Hoàn thành', wide: true },
];

type DueBlocksProps = { data: MyTasksDue; status: TaskStatusFilter; count: (group: MyTaskGroupKey) => number };

// Time blocks of "Việc của tôi": Quá hạn, Hôm nay, Ngày mai and Tuần này side by side, Sau này, Không có hạn, Hoàn thành. Empty blocks stay hidden
// (Hôm nay always shows, with a short line, unless only finished tasks are listed).
export function DueBlocks({ data, status, count }: DueBlocksProps) {
  const blocks: ReactNode[] = [];
  for (const block of BLOCKS) {
    const tasks = data.groups[block.key];
    const keepEmpty = block.key === 'today' && (status === 'all' || data.counts.done < data.counts.total);
    if (tasks.length === 0 && !keepEmpty) continue;
    blocks.push(
      <section data-test="my-tasks-due-group" data-id={block.key} key={block.key} aria-label={block.title} className={cn('min-w-0 rounded-card border border-border bg-surface p-5', block.wide && 'lg:col-span-2')}>
        <h2 className="mb-3 flex items-baseline gap-2 text-xl leading-7 font-semibold">
          {block.title}
          <span data-test="my-tasks-due-count" className={cn('text-sm font-medium tabular-nums', block.key === 'overdue' ? 'text-destructive' : 'text-muted-foreground')}>{count(block.key)}</span>
        </h2>
        {tasks.length === 0 ? (
          <p data-test="my-tasks-due-today-empty" className="py-3 text-muted-foreground">Hôm nay không có việc đến hạn.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {tasks.map((task) => (
              <TaskCard key={task.id} task={task} showTeam today={data.todayDate} />
            ))}
          </div>
        )}
      </section>,
    );
  }
  return <div className="enter-list grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{blocks}</div>;
}
