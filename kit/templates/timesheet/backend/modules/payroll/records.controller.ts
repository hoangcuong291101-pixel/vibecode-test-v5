// LAYER 2 · controllers: periods, attendance and payroll tables, payslip changes, error reports, CSV.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { RECORD_MESSAGES } from "./records.schema";
import { csvFilename, csvResponse, toCsv } from '../../core/lib/csv';
import { attendanceCsv, listPeriods, payrollCsv, readAttendance, readAttendanceDays, readPayroll } from "./periods.service";
import { addPayItem, editPayItem, removePayItem } from "./payroll.service";
import { addReport, closeReport } from "./reports.service";

type C = Context<AppEnv>;
const periodKey = (c: C, raw = c.req.param('key')) => {
  if (!raw || !/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) throw new BusinessError(404, RECORD_MESSAGES.periodNotFound);
  return raw;
};
const id = (c: C, name: string, message: string) => {
  const value = pathId(c.req.param(name));
  if (!value) throw new BusinessError(404, message);
  return value;
};
const emp = (c: C) => id(c, 'emp', RECORD_MESSAGES.itemNotFound);
const db = (c: C) => c.env.DB;

export const periodsHandler = async (c: C) => c.json(await listPeriods(db(c), c.get('now'), currentUser(c)));
export const attendanceHandler = async (c: C) => c.json(await readAttendance(db(c), c.get('now'), currentUser(c), periodKey(c)));
export const daysHandler = async (c: C) => c.json(await readAttendanceDays(db(c), c.get('now'), currentUser(c), periodKey(c), id(c, 'emp', RECORD_MESSAGES.periodNotFound)));
export const payrollHandler = async (c: C) => c.json(await readPayroll(db(c), c.get('now'), currentUser(c), periodKey(c)));
export const editItemHandler = async (c: C) =>
  c.json({ line: await editPayItem(db(c), c.get('now'), periodKey(c), emp(c), c.req.param('item') ?? '', await readObject(c.req)) });
export const removeItemHandler = async (c: C) => c.json({ line: await removePayItem(db(c), c.get('now'), periodKey(c), emp(c), c.req.param('item') ?? '') });
export const addItemHandler = async (c: C) => c.json({ line: await addPayItem(db(c), c.get('now'), periodKey(c), emp(c), await readObject(c.req)) }, 201);
export const addReportHandler = async (c: C) => c.json({ item: await addReport(db(c), c.get('now'), currentUser(c), periodKey(c), await readObject(c.req)) }, 201);
export const resolveReportHandler = async (c: C) =>
  c.json({ item: await closeReport(db(c), c.get('now'), id(c, 'id', RECORD_MESSAGES.reportNotFound), await readObject(c.req)) });

export const attendanceCsvHandler = async (c: C) => {
  const key = periodKey(c, c.req.query('period'));
  const { columns, rows } = await attendanceCsv(db(c), c.get('now'), currentUser(c), key);
  return csvResponse(toCsv(columns, rows), csvFilename('Bảng công', key), rows.length);
};
export const payrollCsvHandler = async (c: C) => {
  const key = periodKey(c, c.req.query('period'));
  const { period, columns, rows } = await payrollCsv(db(c), c.get('now'), currentUser(c), key);
  return csvResponse(toCsv(columns, rows), csvFilename(period.payrollEditable ? 'Bảng lương đang soát' : 'Bảng lương', key), rows.length);
};
