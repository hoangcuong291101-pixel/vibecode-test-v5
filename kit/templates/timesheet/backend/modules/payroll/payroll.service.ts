// LAYER 3 · services: admin changes to a payslip while payroll is under review (SPEC O4, O5).
import { editItemSchema, manualItemSchema, RECORD_MESSAGES } from "./records.schema";
import { netPay } from "./pay-domain";
import { periodState } from '../../core/pure/timesheet/schedule';
import { BusinessError } from '../../core/errors';
import { parseInput } from "../../core/helpers/timesheet-input";
import { deleteManualItem, insertManualItem, readPayEdits, updateManualItem, upsertPayEdit } from "./periods.repo";
import { closePeriods, payLines } from './periods.service';

async function reviewLine(db: D1Database, now: string, key: string, employeeId: number) {
  const world = await closePeriods(db, now);
  const state = periodState(key, world.settings.period, world.today);
  if (state === 'locked') throw new BusinessError(409, RECORD_MESSAGES.payrollClosed);
  if (state !== 'review') throw new BusinessError(409, RECORD_MESSAGES.payrollNotReady);
  const line = (await payLines(db, world, key)).find(row => row.employee === employeeId);
  if (!line) throw new BusinessError(404, RECORD_MESSAGES.itemNotFound);
  return { world, line };
}
async function freshLine(db: D1Database, now: string, key: string, employeeId: number) {
  const world = await closePeriods(db, now);
  const line = (await payLines(db, world, key)).find(row => row.employee === employeeId)!;
  return { ...line, net: netPay(line) };
}
const manualId = (itemKey: string) => (itemKey.startsWith('m:') ? Number(itemKey.slice(2)) : 0);

export async function editPayItem(db: D1Database, now: string, key: string, employeeId: number, itemKey: string, raw: unknown) {
  const { line } = await reviewLine(db, now, key, employeeId);
  const item = line.items.find(row => row.key === itemKey);
  if (!item) throw new BusinessError(404, RECORD_MESSAGES.itemNotFound);
  const data = parseInput(editItemSchema, raw);
  const amount = (data.direction === 'subtract' ? -1 : 1) * data.value;
  await (item.manual ? updateManualItem(db, manualId(itemKey), amount, data.reason)
    : upsertPayEdit(db, key, employeeId, itemKey, amount, 'Sửa tay: ' + data.reason, false)).run();
  return freshLine(db, now, key, employeeId);
}
export async function removePayItem(db: D1Database, now: string, key: string, employeeId: number, itemKey: string) {
  const { line } = await reviewLine(db, now, key, employeeId);
  const item = line.items.find(row => row.key === itemKey);
  if (!item) throw new BusinessError(404, RECORD_MESSAGES.itemNotFound);
  const edits = await readPayEdits(db, key);
  const before = edits[employeeId]?.over[itemKey];
  await (item.manual ? deleteManualItem(db, manualId(itemKey)) : upsertPayEdit(db, key, employeeId, itemKey, before?.amount ?? 0, before?.note ?? '', true)).run();
  return freshLine(db, now, key, employeeId);
}
export async function addPayItem(db: D1Database, now: string, key: string, employeeId: number, raw: unknown) {
  await reviewLine(db, now, key, employeeId);
  const data = parseInput(manualItemSchema, raw);
  await insertManualItem(db, key, employeeId, data.name, (data.direction === 'subtract' ? -1 : 1) * data.value, data.reason).run();
  return freshLine(db, now, key, employeeId);
}
