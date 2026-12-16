// LAYER 3 · services: an employee reports a mistake in a period's attendance or payroll; the admin marks it handled (SPEC O8, O7).
import { RECORD_MESSAGES, reportSchema, resolveReportSchema } from "./records.schema";
import { attendanceEditable, payrollEditable, periodLabel } from '../../core/pure/timesheet/schedule';
import { BusinessError } from '../../core/errors';
import { NO_ACCESS } from "../staff-auth/index";
import { parseInput } from "../../core/helpers/timesheet-input";
import { insertReport, listReports, resolveReport } from "./periods.repo";
import { loadWorld } from "../staff-accounts/index";
import { noticeStatements } from "../timesheet-notifications/index";
import type { SessionUser } from "../../core/timesheet-types";

const LABEL = { attendance: 'bảng công', payroll: 'bảng lương' };
const link = (kind: string, key: string) => '#/records?tab=' + kind + '&period=' + key;

export async function addReport(db: D1Database, now: string, user: SessionUser, key: string, raw: unknown) {
  if (user.role === 'admin') throw new BusinessError(403, NO_ACCESS);
  const world = await loadWorld(db, now.slice(0, 10));
  const { kind, message } = parseInput(reportSchema, raw);
  const set = world.settings.period;
  const open = kind === 'payroll' ? payrollEditable(key, set, world.today) : attendanceEditable(key, set, world.today);
  if (!/^\d{4}-\d{2}$/.test(key) || !open) throw new BusinessError(409, RECORD_MESSAGES.reportClosed);
  const emp = world.employees.find(row => row.id === user.employeeId)!;
  if (emp.startDate > world.today) throw new BusinessError(409, RECORD_MESSAGES.reportClosed);
  await db.batch([insertReport(db, { employee: emp.id, kind, period: key, date: world.today, message }),
    ...noticeStatements(db, world.settings, [{ to: null, kind: 'report', message: emp.fullName + ' báo sai ' + LABEL[kind] + ' ' + periodLabel(key, set).toLowerCase() + '.', link: link(kind, key), at: now }])]);
  const rows = await listReports(db, key, emp.id);
  return rows[rows.length - 1];
}
export async function closeReport(db: D1Database, now: string, id: number, raw: unknown) {
  const { reply } = parseInput(resolveReportSchema, raw);
  const row = (await listReports(db, null, null)).find(item => item.id === id);
  if (!row) throw new BusinessError(404, RECORD_MESSAGES.reportNotFound);
  if (row.status !== 'open') throw new BusinessError(409, RECORD_MESSAGES.reportDone);
  const world = await loadWorld(db, now.slice(0, 10));
  const [result] = await db.batch([resolveReport(db, id, reply), ...noticeStatements(db, world.settings, [{ to: row.employeeId, kind: 'report',
    message: 'Admin đã xử lý báo sai ' + LABEL[row.kind] + (reply ? ': ' + reply : '.'), link: link(row.kind, row.period), at: now }])]);
  if (!result.meta.changes) throw new BusinessError(409, RECORD_MESSAGES.reportDone);
  return { ...row, status: 'resolved' as const, reply };
}
