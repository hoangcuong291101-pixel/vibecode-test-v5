// LAYER 2 · controllers: schedule.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser, today } from "../staff-auth/index";
import { readObject } from "../../core/helpers/timesheet-input";
import { changeRoster, readSchedule, resetDayHours, saveDayHours } from './schedule.service';

type C = Context<AppEnv>;
export const readHandler = async (c: C) => c.json(await readSchedule(c.env.DB, today(c), currentUser(c), c.req.query()));
export const dayHoursHandler = async (c: C) => c.json(await saveDayHours(c.env.DB, today(c), c.req.param('date') ?? '', await readObject(c.req)));
export const resetDayHoursHandler = async (c: C) => c.json(await resetDayHours(c.env.DB, today(c), c.req.param('date') ?? ''));
export const rosterHandler = (action: 'add' | 'remove') => async (c: C) =>
  c.json(await changeRoster(c.env.DB, today(c), currentUser(c), c.req.param('date') ?? '', action, await readObject(c.req)));
