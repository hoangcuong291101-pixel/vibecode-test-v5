// LAYER 3 · services: "Việc của tôi" (tasks given to the caller in every workspace) and the global search.
import { addDays, todayInVietnam } from '../../core/utils/dates';
import * as statusesRepository from './statuses.repo';
import { findMembership } from '../team-workspace/index';
import * as tasksRepository from './task.repo';
import type { Task, TaskBrief, TaskFilter } from './task.repo';
import { PAGE_SIZE, parsePage, parseSearchTerm } from '../../core/helpers/validation';
import type { Page } from '../../core/helpers/validation';
import { parseOptionalId } from './search.schema';

const GROUP_LIMIT = 100;
const GROUP_NAMES = ['overdue', 'today', 'tomorrow', 'thisWeek', 'later', 'noDate', 'done'] as const;
type GroupName = (typeof GROUP_NAMES)[number];

export type MyTasksQuery = { view?: string; column?: string; status?: string; team?: string; label?: string; page?: string };
export type DueView = {
  todayDate: string;
  groups: Record<GroupName, Task[]>;
  counts: Record<GroupName | 'total', number>;
};


function myFilter(userId: number, query: MyTasksQuery): TaskFilter {
  return {
    memberOf: userId,
    assignedTo: userId,
    statusId: parseOptionalId(query.status),
    workspaceId: parseOptionalId(query.team),
    label: parseOptionalId(query.label),
  };
}

export function groupOf(brief: TaskBrief, today: string): GroupName {
  if (brief.isComplete) return 'done';
  if (brief.dueDate === null) return 'noDate';
  if (brief.dueDate < today) return 'overdue';
  if (brief.dueDate === today) return 'today';
  if (brief.dueDate === addDays(today, 1)) return 'tomorrow';
  if (brief.dueDate <= addDays(today, 6)) return 'thisWeek';
  return 'later';
}

async function dueView(db: D1Database, filter: TaskFilter): Promise<DueView> {
  const today = todayInVietnam();
  const briefs = await tasksRepository.listTaskBriefs(db, filter);
  const ids: Record<GroupName, number[]> = { overdue: [], today: [], tomorrow: [], thisWeek: [], later: [], noDate: [], done: [] };
  for (const brief of briefs) ids[groupOf(brief, today)].push(brief.id);
  const counts = { total: briefs.length } as DueView['counts'];
  const groups = {} as DueView['groups'];
  for (const name of GROUP_NAMES) {
    counts[name] = ids[name].length;
    groups[name] = await tasksRepository.listTasksByIds(db, filter, ids[name].slice(0, GROUP_LIMIT));
  }
  return { todayDate: today, groups, counts };
}

async function taskPage(db: D1Database, filter: TaskFilter, rawPage: string | undefined): Promise<Page<Task>> {
  const page = parsePage(rawPage);
  const [items, total] = await Promise.all([
    tasksRepository.listTasks(db, filter, 'due', PAGE_SIZE, (page - 1) * PAGE_SIZE),
    tasksRepository.countTasks(db, filter),
  ]);
  return { items, total, page, pageSize: PAGE_SIZE };
}

async function kanbanView(db: D1Database, userId: number, filter: TaskFilter, query: MyTasksQuery) {
  const requested = filter.workspaceId;
  const available = requested === undefined || await findMembership(db, requested, userId) === null
    ? await tasksRepository.findFirstWorkspaceId(db, userId) : requested;
  if (available === undefined) return { workspaceId: null, columns: [] };
  const statuses = await statusesRepository.listStatuses(db, available);
  const selected = parseOptionalId(query.column);
  const columns = await Promise.all(statuses.filter(status => selected === undefined || status.id === selected).map(async status => {
    const scoped = { ...filter, workspaceId: available, statusId: status.id };
    const page = await taskPage(db, scoped, selected === undefined ? undefined : query.page);
    return { status, items: page.items, count: page.total, page: page.page, pageSize: page.pageSize };
  }));
  return { workspaceId: available, columns };
}

export async function myTasks(db: D1Database, userId: number, query: MyTasksQuery): Promise<{ total: number } | DueView | Page<Task> | Awaited<ReturnType<typeof kanbanView>>> {
  const filter = myFilter(userId, query);
  if (query.view === 'open-count') return { total: await tasksRepository.countTasks(db, { ...filter, openOnly: true }) };
  if (query.view === 'kanban') return kanbanView(db, userId, filter, query);
  return query.view === 'due' ? dueView(db, filter) : taskPage(db, filter, query.page);
}

// Search covers every workspace of the caller, each with its own visibility rule.
export async function searchTasks(
  db: D1Database,
  userId: number,
  query: { q?: string; status?: string; page?: string },
): Promise<Page<Task>> {
  const searchTerm = parseSearchTerm(query.q);
  if (searchTerm === null) return { items: [], total: 0, page: 1, pageSize: PAGE_SIZE };
  const filter: TaskFilter = { memberOf: userId, visibleTo: userId, searchTerm, statusId: parseOptionalId(query.status) };
  return taskPage(db, filter, query.page);
}
