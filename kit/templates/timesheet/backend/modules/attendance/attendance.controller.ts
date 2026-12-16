// LAYER 2 · controllers: clock board, clock in/out, typed times.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { ATTENDANCE_MESSAGES } from "./attendance.schema";
import { clockIn, clockOut, readClock, saveTimes } from './attendance.service';

type C = Context<AppEnv>;
// An employee may send no body at all.
const optionalBody = async (c: C) => { const text = await c.req.text(); return text === '' ? {} : readObject({ json: async () => JSON.parse(text) }); };
export const boardHandler = async (c: C) => c.json(await readClock(c.env.DB, c.get('now'), currentUser(c)));
export const inHandler = async (c: C) => c.json(await clockIn(c.env.DB, c.get('now'), currentUser(c), await optionalBody(c)));
export const outHandler = async (c: C) => c.json(await clockOut(c.env.DB, c.get('now'), currentUser(c), await optionalBody(c)));
export const timesHandler = async (c: C) => {
  const id = pathId(c.req.param('id'));
  if (!id) throw new BusinessError(404, ATTENDANCE_MESSAGES.notFound);
  return c.json(await saveTimes(c.env.DB, c.get('now'), id, c.req.param('date') ?? '', await readObject(c.req)));
};
