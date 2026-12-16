export type CounterKind = 'SP' | 'PN' | 'PX' | 'DH' | 'KK';

export function formatCode(kind: CounterKind, num: number): string {
  return `${kind}-${String(num).padStart(6, '0')}`;
}

export async function nextWorkspaceCode(db: D1Database, workspaceId: number, kind: CounterKind): Promise<string> {
  const row = await db
    .prepare(
      `INSERT INTO workspace_counters (workspace_id, kind, last_no)
       VALUES (?, ?, 1)
       ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1
       RETURNING last_no`,
    )
    .bind(workspaceId, kind)
    .first<{ last_no: number }>();
  return formatCode(kind, Number(row?.last_no ?? 1));
}
