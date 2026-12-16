import type { HrRole as Role } from '../../core/helpers/hr-roles';

export type WorkspaceSettings = {
  contactEmail: string | null;
  careersSlug: string;
  careersEnabled: boolean;
  careersIntro: string;
};

export type Department = { id: number; name: string; color: string; createdAt: string };
export type EmailTemplate = { id: number; name: string; subject: string; body: string; position: number };
export type InviteCode = { id: number; code: string; role: Exclude<Role, 'owner'>; expiresAt: string; createdAt: string };

export async function getSettings(db: D1Database, workspaceId: number): Promise<WorkspaceSettings | null> {
  const row = await db
    .prepare('SELECT contact_email, careers_slug, careers_enabled, careers_intro FROM workspace_settings WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ contact_email: string | null; careers_slug: string; careers_enabled: number; careers_intro: string }>();
  if (!row) return null;
  return {
    contactEmail: row.contact_email,
    careersSlug: row.careers_slug,
    careersEnabled: row.careers_enabled === 1,
    careersIntro: row.careers_intro,
  };
}

export async function isCareersSlugTaken(db: D1Database, slug: string, exceptWorkspaceId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM workspace_settings WHERE careers_slug = ? AND workspace_id <> ?')
    .bind(slug, exceptWorkspaceId)
    .first();
  return row !== null;
}

export async function updateSettings(
  db: D1Database,
  workspaceId: number,
  input: { contactEmail: string | null; careersSlug: string; careersEnabled: boolean; careersIntro: string },
): Promise<void> {
  await db
    .prepare(
      `UPDATE workspace_settings
       SET contact_email = ?, careers_slug = ?, careers_enabled = ?, careers_intro = ?
       WHERE workspace_id = ?`,
    )
    .bind(input.contactEmail, input.careersSlug, input.careersEnabled ? 1 : 0, input.careersIntro, workspaceId)
    .run();
}

export async function listDefaultCriteria(db: D1Database, workspaceId: number): Promise<{ id: number; label: string; position: number }[]> {
  const { results } = await db
    .prepare('SELECT id, label, position FROM default_criteria WHERE workspace_id = ? ORDER BY position, id')
    .bind(workspaceId)
    .all<{ id: number; label: string; position: number }>();
  return results;
}

export async function replaceDefaultCriteria(db: D1Database, workspaceId: number, items: string[]): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM default_criteria WHERE workspace_id = ?').bind(workspaceId),
  ];
  items.forEach((label, idx) => {
    stmts.push(db.prepare('INSERT INTO default_criteria (workspace_id, label, position) VALUES (?, ?, ?)').bind(workspaceId, label, idx));
  });
  await db.batch(stmts);
}

export async function listDepartments(db: D1Database, workspaceId: number): Promise<Department[]> {
  const { results } = await db
    .prepare('SELECT id, name, color, created_at FROM departments WHERE workspace_id = ? ORDER BY name COLLATE NOCASE, id')
    .bind(workspaceId)
    .all<{ id: number; name: string; color: string; created_at: string }>();
  return results.map((r) => ({ id: r.id, name: r.name, color: r.color, createdAt: r.created_at }));
}

export async function findDepartment(db: D1Database, workspaceId: number, id: number): Promise<Department | null> {
  const row = await db
    .prepare('SELECT id, name, color, created_at FROM departments WHERE workspace_id = ? AND id = ?')
    .bind(workspaceId, id)
    .first<{ id: number; name: string; color: string; created_at: string }>();
  return row ? { id: row.id, name: row.name, color: row.color, createdAt: row.created_at } : null;
}

export async function departmentNameTaken(db: D1Database, workspaceId: number, name: string, exceptId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM departments WHERE workspace_id = ? AND lower(name) = lower(?) AND id <> ?')
    .bind(workspaceId, name, exceptId)
    .first();
  return row !== null;
}

export async function insertDepartment(db: D1Database, workspaceId: number, name: string, color: string, now: string): Promise<number> {
  const res = await db
    .prepare('INSERT INTO departments (workspace_id, name, color, created_at) VALUES (?, ?, ?, ?)')
    .bind(workspaceId, name, color, now)
    .run();
  return res.meta.last_row_id;
}

export async function updateDepartment(db: D1Database, workspaceId: number, id: number, name: string, color: string): Promise<boolean> {
  const res = await db
    .prepare('UPDATE departments SET name = ?, color = ? WHERE workspace_id = ? AND id = ?')
    .bind(name, color, workspaceId, id)
    .run();
  return res.meta.changes === 1;
}

export async function isDepartmentInUse(db: D1Database, id: number): Promise<boolean> {
  const job = await db.prepare('SELECT 1 FROM jobs WHERE department_id = ? LIMIT 1').bind(id).first();
  if (job) return true;
  const emp = await db.prepare('SELECT 1 FROM employees WHERE department_id = ? LIMIT 1').bind(id).first();
  return emp !== null;
}

export async function deleteDepartment(db: D1Database, workspaceId: number, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM departments WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
  return res.meta.changes === 1;
}

export async function listEmailTemplates(db: D1Database, workspaceId: number): Promise<EmailTemplate[]> {
  const { results } = await db
    .prepare('SELECT id, name, subject, body, position FROM email_templates WHERE workspace_id = ? ORDER BY position, id')
    .bind(workspaceId)
    .all<EmailTemplate>();
  return results;
}

export async function insertEmailTemplate(
  db: D1Database,
  workspaceId: number,
  input: { name: string; subject: string; body: string; now: string },
): Promise<number> {
  const maxRow = await db
    .prepare('SELECT COALESCE(MAX(position), -1) AS p FROM email_templates WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ p: number }>();
  const pos = (maxRow?.p ?? -1) + 1;
  const res = await db
    .prepare(
      'INSERT INTO email_templates (workspace_id, name, subject, body, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(workspaceId, input.name, input.subject, input.body, pos, input.now, input.now)
    .run();
  return res.meta.last_row_id;
}

export async function updateEmailTemplate(
  db: D1Database,
  workspaceId: number,
  id: number,
  input: { name: string; subject: string; body: string; now: string },
): Promise<boolean> {
  const res = await db
    .prepare('UPDATE email_templates SET name = ?, subject = ?, body = ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
    .bind(input.name, input.subject, input.body, input.now, workspaceId, id)
    .run();
  return res.meta.changes === 1;
}

export async function deleteEmailTemplate(db: D1Database, workspaceId: number, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM email_templates WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
  return res.meta.changes === 1;
}

export async function listInviteCodes(db: D1Database, workspaceId: number, now: string): Promise<InviteCode[]> {
  const { results } = await db
    .prepare(
      `SELECT id, code, role, expires_at, created_at
       FROM workspace_invite_codes
       WHERE workspace_id = ? AND used_at IS NULL AND expires_at > ?
       ORDER BY created_at DESC, id DESC`,
    )
    .bind(workspaceId, now)
    .all<{ id: number; code: string; role: Exclude<Role, 'owner'>; expires_at: string; created_at: string }>();
  return results.map((r) => ({ id: r.id, code: r.code, role: r.role, expiresAt: r.expires_at, createdAt: r.created_at }));
}

export async function insertInviteCode(
  db: D1Database,
  input: { workspaceId: number; code: string; role: Exclude<Role, 'owner'>; createdBy: number; expiresAt: string; createdAt: string },
): Promise<InviteCode> {
  const res = await db
    .prepare(
      `INSERT INTO workspace_invite_codes (workspace_id, code, role, created_by, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.workspaceId, input.code, input.role, input.createdBy, input.expiresAt, input.createdAt)
    .run();
  return { id: res.meta.last_row_id, code: input.code, role: input.role, expiresAt: input.expiresAt, createdAt: input.createdAt };
}

export async function deleteInviteCode(db: D1Database, workspaceId: number, id: number): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM workspace_invite_codes WHERE workspace_id = ? AND id = ? AND used_at IS NULL')
    .bind(workspaceId, id)
    .run();
  return res.meta.changes === 1;
}

export async function findInviteByCode(
  db: D1Database,
  code: string,
): Promise<{ id: number; workspaceId: number; workspaceName: string; role: Exclude<Role, 'owner'>; usedAt: string | null; expiresAt: string } | null> {
  const row = await db
    .prepare(
      `SELECT c.id, c.workspace_id, w.name AS workspace_name, c.role, c.used_at, c.expires_at
       FROM workspace_invite_codes c
       JOIN workspaces w ON w.id = c.workspace_id
       WHERE upper(c.code) = upper(?)`,
    )
    .bind(code)
    .first<{ id: number; workspace_id: number; workspace_name: string; role: Exclude<Role, 'owner'>; used_at: string | null; expires_at: string }>();
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    role: row.role,
    usedAt: row.used_at,
    expiresAt: row.expires_at,
  };
}

export async function markInviteUsedAndJoin(
  db: D1Database,
  inviteId: number,
  workspaceId: number,
  userId: number,
  role: Exclude<Role, 'owner'>,
  now: string,
): Promise<boolean> {
  const [marked] = await db.batch([
    db.prepare('UPDATE workspace_invite_codes SET used_by = ?, used_at = ? WHERE id = ? AND used_at IS NULL AND expires_at > ?')
      .bind(userId, now, inviteId, now),
    db.prepare('INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)')
      .bind(workspaceId, userId, role, now),
  ]);
  return marked.meta.changes === 1;
}
