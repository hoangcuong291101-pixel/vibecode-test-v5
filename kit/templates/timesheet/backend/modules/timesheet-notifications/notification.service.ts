// LAYER 3 · services: who receives which notification (O7).
import type { Settings } from '../../core/pure/timesheet/types';
import { BusinessError } from '../../core/errors';
import { insertNotice, listNotices, markAllNotices, markNotice } from './notification.repo';
import type { NewNotice } from './notification.repo';
import type { SessionUser } from "../../core/timesheet-types";

const NOT_FOUND = 'Không tìm thấy thông báo này.';
const INBOX_SIZE = 50;
const inboxOf = (user: SessionUser) => (user.role === 'admin' ? null : user.employeeId);

export const getInbox = (db: D1Database, user: SessionUser) => listNotices(db, inboxOf(user), INBOX_SIZE);
export async function readNotice(db: D1Database, user: SessionUser, rawId: string) {
  const id = /^[1-9]\d{0,15}$/.test(rawId) ? Number(rawId) : 0;
  const row = id ? await markNotice(db, inboxOf(user), id) : null;
  if (!row) throw new BusinessError(404, NOT_FOUND);
  return row;
}
export const readAllNotices = (db: D1Database, user: SessionUser) => markAllNotices(db, inboxOf(user));

// Prepared statements to add to a write batch. The admin only gets the kinds turned on in Settings › Thông báo;
// employees always get the notices about their own requests and payslips.
export function noticeStatements(db: D1Database, settings: Settings, notices: NewNotice[]): D1PreparedStatement[] {
  return notices.filter(notice => notice.to !== null || settings.notify[notice.kind]).map(notice => insertNotice(db, notice));
}
