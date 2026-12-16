// LAYER 3 · services: salary advances (SPEC O8, O7). Ported from sketch/screens-advances.js.
import { ADVANCE_MESSAGES, advanceRejectSchema, advanceRequestSchema, overLimit } from "./advances.schema";
import { advanceLimit } from "./advances-domain";
import { attendanceEditable, computedUpto, employeeIsActive, periodLabel, periodOf, periodRange, typeEnabled } from '../../core/pure/timesheet/schedule';
import type { Advance, AdvanceStatus, World } from '../../core/pure/timesheet/types';
import { money } from '../../core/pure/timesheet/format';
import { BusinessError } from '../../core/errors';
import { NO_ACCESS } from "../staff-auth/index";
import { parseInput } from "../../core/helpers/timesheet-input";
import { decideAdvance, insertAdvance, latestAdvanceId } from "./advances.repo";
import { loadWorld } from "../staff-accounts/index";
import { noticeStatements } from "../timesheet-notifications/index";
import type { SessionUser } from "../../core/timesheet-types";

function toRow(world: World, row: Advance) {
  const emp = world.employees.find(item => item.id === row.employee)!;
  const period = periodOf(row.date, world.settings.period);
  return {
    id: row.id, employeeId: row.employee, fullName: emp.fullName, scheduleType: emp.scheduleType, amount: row.amount, reason: row.reason,
    date: row.date, status: row.status, note: row.note, period, periodLabel: periodLabel(period, world.settings.period),
  };
}
const latestFirst = (a: Advance, b: Advance) => b.date.localeCompare(a.date) || b.id - a.id;
const canAsk = (world: World, user: SessionUser) => {
  const emp = world.employees.find(row => row.id === user.employeeId);
  return employeeIsActive(world, emp) && typeEnabled(world, emp.scheduleType) ? emp : null;
};

// Admin: every request and the current period (for the KPIs). Employee: own requests, limit and whether they may ask.
export async function readAdvances(db: D1Database, today: string, user: SessionUser) {
  const world = await loadWorld(db, today);
  const set = world.settings.period;
  const key = periodOf(today, set);
  const [start, end] = periodRange(key, set);
  const base = { settings: world.settings.advance, period: { key, label: periodLabel(key, set), start, end }, upto: computedUpto(key, set, today) };
  if (user.role === 'admin') return { ...base, items: [...world.advances].sort(latestFirst).map(row => toRow(world, row)), limit: null, active: true };
  const emp = world.employees.find(row => row.id === user.employeeId)!;
  return {
    ...base, items: world.advances.filter(row => row.employee === emp.id).sort(latestFirst).map(row => toRow(world, row)),
    limit: advanceLimit(world, emp), active: canAsk(world, user) !== null,
  };
}

export async function requestAdvance(db: D1Database, now: string, user: SessionUser, raw: unknown) {
  if (user.role === 'admin') throw new BusinessError(403, NO_ACCESS);
  const today = now.slice(0, 10);
  const world = await loadWorld(db, today);
  if (!world.settings.advance.enabled) throw new BusinessError(409, ADVANCE_MESSAGES.off);
  const emp = canAsk(world, user);
  if (!emp) throw new BusinessError(409, ADVANCE_MESSAGES.inactive);
  const data = parseInput(advanceRequestSchema, raw);
  const limit = advanceLimit(world, emp);
  if (!limit.countLeft) throw new BusinessError(409, ADVANCE_MESSAGES.noCount);
  if (data.amount > limit.left) throw new BusinessError(400, overLimit(money(limit.left)));
  const row = { employee: emp.id, amount: data.amount, reason: data.reason, date: today };
  await db.batch([insertAdvance(db, row),
    ...noticeStatements(db, world.settings, [{ to: null, kind: 'advance', message: emp.fullName + ' xin ứng ' + money(data.amount) + '.', link: '#/advances', at: now }])]);
  return toRow(world, { ...row, id: await latestAdvanceId(db), status: 'pending', note: '' });
}

function pendingOf(world: World, id: number) {
  const row = world.advances.find(item => item.id === id);
  if (!row) throw new BusinessError(404, ADVANCE_MESSAGES.notFound);
  if (row.status !== 'pending') throw new BusinessError(409, ADVANCE_MESSAGES.notPending);
  return row;
}
async function decide(db: D1Database, world: World, row: Advance, status: AdvanceStatus, note: string, notices: Parameters<typeof noticeStatements>[2]) {
  const [result] = await db.batch([decideAdvance(db, row.id, status, note), ...noticeStatements(db, world.settings, notices)]);
  if (!result.meta.changes) throw new BusinessError(409, ADVANCE_MESSAGES.notPending);
  return toRow(world, { ...row, status, note });
}

// The requester cancels a pending request; someone else's id is 404.
export async function cancelAdvance(db: D1Database, today: string, user: SessionUser, id: number) {
  if (user.role === 'admin') throw new BusinessError(403, NO_ACCESS);
  const world = await loadWorld(db, today);
  if (!world.advances.some(item => item.id === id && item.employee === user.employeeId)) throw new BusinessError(404, ADVANCE_MESSAGES.notFound);
  const row = pendingOf(world, id);
  return decide(db, world, row, 'cancelled', row.note, []);
}

// Approval only while the period still collects attendance: after that the payslip draft is computed (sketch: dateEditable).
export async function approveAdvance(db: D1Database, now: string, id: number) {
  const world = await loadWorld(db, now.slice(0, 10));
  const row = pendingOf(world, id);
  const set = world.settings.period;
  if (!attendanceEditable(periodOf(row.date, set), set, world.today)) throw new BusinessError(409, ADVANCE_MESSAGES.locked);
  return decide(db, world, row, 'approved', '', [{ to: row.employee, kind: 'advance', message: 'Đơn ứng ' + money(row.amount) + ' đã được duyệt.', link: '#/advances', at: now }]);
}

export async function rejectAdvance(db: D1Database, now: string, id: number, raw: unknown) {
  const world = await loadWorld(db, now.slice(0, 10));
  const row = pendingOf(world, id);
  const { note } = parseInput(advanceRejectSchema, raw);
  return decide(db, world, row, 'rejected', note, [{ to: row.employee, kind: 'advance', message: 'Đơn ứng ' + money(row.amount) + ' bị từ chối: ' + note, link: '#/advances', at: now }]);
}
