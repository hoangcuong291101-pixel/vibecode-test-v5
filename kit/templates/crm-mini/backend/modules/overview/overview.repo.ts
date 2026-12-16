import type { OverviewFollowUpItem, OverviewResponse, OverviewScope, OverviewStageItem } from './overview.schema';
import { ensureDefaultStages } from '../deals/index';

function vnTodayAndMonthStart(): { todayDate: string; monthStartIso: string } {
  const vnNow = new Date(Date.now() + 7 * 3600_000);
  const todayDate = vnNow.toISOString().slice(0, 10);
  const monthStartUtcMs = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), 1) - 7 * 3600_000;
  return { todayDate, monthStartIso: new Date(monthStartUtcMs).toISOString() };
}

export async function getOverview(
  db: D1Database,
  workspaceId: number,
  userId: number,
  scope: OverviewScope,
): Promise<OverviewResponse> {
  await ensureDefaultStages(db, workspaceId);
  const { todayDate, monthStartIso } = vnTodayAndMonthStart();
  const mineFilter = scope === 'mine';

  const stageRows = await (mineFilter
    ? db
        .prepare(
          `SELECT s.id, s.name, COUNT(d.id) AS cnt, COALESCE(SUM(d.value), 0) AS total_val
           FROM deal_stages s
           LEFT JOIN deals d ON d.stage_id = s.id AND d.workspace_id = ? AND d.owner_id = ?
           WHERE s.workspace_id = ? AND s.kind = 'open'
           GROUP BY s.id, s.name
           ORDER BY s.position ASC, s.id ASC`,
        )
        .bind(workspaceId, userId, workspaceId)
    : db
        .prepare(
          `SELECT s.id, s.name, COUNT(d.id) AS cnt, COALESCE(SUM(d.value), 0) AS total_val
           FROM deal_stages s
           LEFT JOIN deals d ON d.stage_id = s.id AND d.workspace_id = ?
           WHERE s.workspace_id = ? AND s.kind = 'open'
           GROUP BY s.id, s.name
           ORDER BY s.position ASC, s.id ASC`,
        )
        .bind(workspaceId, workspaceId)
  ).all<{ id: number; name: string; cnt: number; total_val: number }>();

  const stages: OverviewStageItem[] = stageRows.results.map((r) => ({
    id: r.id,
    name: r.name,
    count: r.cnt,
    totalValue: r.total_val,
  }));

  const openCount = stages.reduce((sum, s) => sum + s.count, 0);
  const openValue = stages.reduce((sum, s) => sum + s.totalValue, 0);

  const wonRow = await (mineFilter
    ? db
        .prepare(
          `SELECT COUNT(*) AS cnt, COALESCE(SUM(d.value), 0) AS total_val
           FROM deals d
           JOIN deal_stages s ON s.id = d.stage_id
           WHERE d.workspace_id = ? AND d.owner_id = ? AND s.kind = 'won' AND d.closed_at >= ?`,
        )
        .bind(workspaceId, userId, monthStartIso)
    : db
        .prepare(
          `SELECT COUNT(*) AS cnt, COALESCE(SUM(d.value), 0) AS total_val
           FROM deals d
           JOIN deal_stages s ON s.id = d.stage_id
           WHERE d.workspace_id = ? AND s.kind = 'won' AND d.closed_at >= ?`,
        )
        .bind(workspaceId, monthStartIso)
  ).first<{ cnt: number; total_val: number }>();

  const contactsRow = await (mineFilter
    ? db
        .prepare(
          `SELECT COUNT(*) AS total,
             SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_cnt
           FROM contacts
           WHERE workspace_id = ? AND owner_id = ?`,
        )
        .bind(monthStartIso, workspaceId, userId)
    : db
        .prepare(
          `SELECT COUNT(*) AS total,
             SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_cnt
           FROM contacts
           WHERE workspace_id = ?`,
        )
        .bind(monthStartIso, workspaceId)
  ).first<{ total: number; new_cnt: number | null }>();

  const { results: fuRows } = await db
    .prepare(
      `SELECT f.id, f.contact_id, c.name AS contact_name, f.title, f.due_date, f.due_time
       FROM follow_ups f
       JOIN contacts c ON c.id = f.contact_id
       WHERE f.workspace_id = ? AND f.owner_id = ? AND f.done_at IS NULL AND f.due_date <= ?
       ORDER BY (f.due_date < ?) DESC, f.due_date ASC, f.due_time ASC, f.id ASC
       LIMIT 10`,
    )
    .bind(workspaceId, userId, todayDate, todayDate)
    .all<{ id: number; contact_id: number; contact_name: string; title: string; due_date: string; due_time: string }>();

  const followUps: OverviewFollowUpItem[] = fuRows.map((r) => ({
    id: r.id,
    contactId: r.contact_id,
    contactName: r.contact_name,
    title: r.title,
    dueDate: r.due_date,
    dueTime: r.due_time,
    overdue: r.due_date < todayDate,
  }));

  return {
    scope,
    openCount,
    openValue,
    wonCountThisMonth: wonRow?.cnt ?? 0,
    wonValueThisMonth: wonRow?.total_val ?? 0,
    newContactsThisMonth: contactsRow?.new_cnt ?? 0,
    totalContacts: contactsRow?.total ?? 0,
    stages,
    followUps,
  };
}
