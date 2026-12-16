// LAYER 3 · services: leave requests (SPEC O6, O7; features/leave-approval.md).
import { LEAVE_MESSAGES, leaveRequestSchema, leaveReviewSchema } from "./leave.schema";
import { leaveDays, leaveLeft, leaveUsed } from "./leave-domain";
import { employeeIsActive, rangeTouchesLocked, typeEnabled } from '../../core/pure/timesheet/schedule';
import type { Leave, LeaveStatus, World } from '../../core/pure/timesheet/types';
import { vnShort } from '../../core/pure/timesheet/dates';
import { BusinessError } from '../../core/errors';
import { NO_ACCESS } from "../staff-auth/index";
import { parseInput } from "../../core/helpers/timesheet-input";
import { decideLeave, insertLeave } from "./leave.repo";
import { loadWorld } from "../staff-accounts/index";
import { noticeStatements } from "../timesheet-notifications/index";
import type { SessionUser } from "../../core/timesheet-types";

export const LEAVE_STATUS: Record<LeaveStatus, string> = { pending: 'Chờ duyệt', paid: 'Nghỉ có lương', unpaid: 'Nghỉ không lương', rejected: 'Từ chối', cancelled: 'Đã huỷ' };
const range = (row: Pick<Leave, 'start' | 'end'>) => vnShort(row.start) + (row.end !== row.start ? ' – ' + vnShort(row.end) : '');

function toRow(world: World, row: Leave) {
  const emp = world.employees.find(item => item.id === row.employee)!;
  return {
    id: row.id, employeeId: row.employee, fullName: emp.fullName, scheduleType: emp.scheduleType, start: row.start, end: row.end,
    reason: row.reason, status: row.status, note: row.note, created: row.created, days: leaveDays(world, row),
  };
}
// The admin sees every request (newest first) and what is left per person; an employee only their own (latest dates first) and their totals.
export async function readLeave(db: D1Database, today: string, user: SessionUser) {
  const world = await loadWorld(db, today);
  const paidDays = world.settings.leave.paidDays;
  if (user.role === 'admin') {
    const items = [...world.leaves].sort((a, b) => b.created.localeCompare(a.created) || b.id - a.id).map(row => toRow(world, row));
    const leftByEmployee = Object.fromEntries(world.employees.map(emp => [emp.id, leaveLeft(world, emp.id)]));
    return { items, paidDays, left: 0, pending: 0, used: 0, leftByEmployee };
  }
  const id = user.employeeId!;
  const mine = world.leaves.filter(row => row.employee === id).sort((a, b) => b.start.localeCompare(a.start) || b.id - a.id);
  return {
    items: mine.map(row => toRow(world, row)), paidDays, left: leaveLeft(world, id),
    pending: mine.filter(row => row.status === 'pending').length, used: leaveUsed(world, id), leftByEmployee: {},
  };
}

function activeSelf(world: World, user: SessionUser) {
  if (user.role === 'admin') throw new BusinessError(403, NO_ACCESS);
  const emp = world.employees.find(row => row.id === user.employeeId);
  if (!employeeIsActive(world, emp) || !typeEnabled(world, emp.scheduleType)) throw new BusinessError(409, LEAVE_MESSAGES.inactive);
  return emp;
}
const latestId = async (db: D1Database) => Number((await db.prepare('SELECT max(id) AS id FROM leave_requests').first<{ id: number }>())?.id);

export async function requestLeave(db: D1Database, now: string, user: SessionUser, raw: unknown) {
  const today = now.slice(0, 10);
  const world = await loadWorld(db, today);
  const emp = activeSelf(world, user);
  const data = parseInput(leaveRequestSchema(today), raw);
  if (rangeTouchesLocked(data.start, data.end, world.settings.period, today)) throw new BusinessError(409, LEAVE_MESSAGES.locked);
  if (world.leaves.some(row => row.employee === emp.id && ['pending', 'paid', 'unpaid'].includes(row.status) && data.start <= row.end && row.start <= data.end)) {
    throw new BusinessError(409, LEAVE_MESSAGES.overlap);
  }
  const row = { employee: emp.id, start: data.start, end: data.end, reason: data.reason, created: today };
  if (!leaveDays(world, row)) throw new BusinessError(400, LEAVE_MESSAGES.noWork);
  await db.batch([insertLeave(db, row),
    ...noticeStatements(db, world.settings, [{ to: null, kind: 'leave', message: emp.fullName + ' xin nghỉ ' + range(row) + '.', link: '#/leave', at: now }])]);
  const id = await latestId(db);
  return toRow(world, { ...row, id, status: 'pending', note: '' });
}

function pendingOf(world: World, id: number) {
  const row = world.leaves.find(item => item.id === id);
  if (!row) throw new BusinessError(404, LEAVE_MESSAGES.notFound);
  if (row.status !== 'pending') throw new BusinessError(409, LEAVE_MESSAGES.notPending);
  return row;
}
async function decide(db: D1Database, row: Leave, status: LeaveStatus, note: string, notices: Parameters<typeof noticeStatements>[2], world: World) {
  const [result] = await db.batch([decideLeave(db, row.id, status, note), ...noticeStatements(db, world.settings, notices)]);
  if (!result.meta.changes) throw new BusinessError(409, LEAVE_MESSAGES.notPending);
  return toRow(world, { ...row, status, note });
}

// The requester cancels a pending request; someone else's id is 404.
export async function cancelLeave(db: D1Database, today: string, user: SessionUser, id: number) {
  const world = await loadWorld(db, today);
  if (user.role === 'admin') throw new BusinessError(403, NO_ACCESS);
  const found = world.leaves.find(item => item.id === id && item.employee === user.employeeId);
  if (!found) throw new BusinessError(404, LEAVE_MESSAGES.notFound);
  return decide(db, pendingOf(world, id), 'cancelled', found.note, [], world);
}

// Admin: paid (within what is left this year), unpaid, or rejected (note required). Paid/unpaid are blocked by a closed period or a clock entry.
export async function reviewLeave(db: D1Database, now: string, id: number, raw: unknown) {
  const today = now.slice(0, 10);
  const world = await loadWorld(db, today);
  const row = pendingOf(world, id);
  const { decision, note } = parseInput(leaveReviewSchema, raw);
  if (decision !== 'rejected') {
    if (rangeTouchesLocked(row.start, row.end, world.settings.period, today)) throw new BusinessError(409, LEAVE_MESSAGES.decisionLocked);
    if (world.entries.some(entry => entry.employee === row.employee && entry.date >= row.start && entry.date <= row.end)) {
      throw new BusinessError(409, LEAVE_MESSAGES.decisionClocked);
    }
    const left = leaveLeft(world, row.employee);
    if (decision === 'paid' && leaveDays(world, row) > left) throw new BusinessError(409, LEAVE_MESSAGES.noPaid(left));
  }
  const message = 'Đơn nghỉ ' + range(row) + ': ' + LEAVE_STATUS[decision].toLowerCase() + (note ? ' · ' + note : '') + '.';
  return decide(db, row, decision, note, [{ to: row.employee, kind: 'leave', message, link: '#/leave', at: now }], world);
}
