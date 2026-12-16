// LAYER 2 · controllers: settings (admin only). Every save answers with the whole settings view.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { today } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { PEOPLE_MESSAGES } from "../staff-accounts/index";
import { SETTINGS_MESSAGES } from "../staff-accounts/index";
import * as service from './settings.service';

type C = Context<AppEnv>;
const id = (c: C, message: string = SETTINGS_MESSAGES.notFound) => {
  const value = pathId(c.req.param('id'));
  if (!value) throw new BusinessError(404, message);
  return value;
};
const body = (c: C) => readObject(c.req);

export const readHandler = async (c: C) => c.json(await service.readSettings(c.env.DB, today(c)));
export const typesHandler = async (c: C) => c.json(await service.saveTypes(c.env.DB, today(c), await body(c)));
export const typeDefaultHandler = async (c: C) => c.json(await service.saveTypeDefault(c.env.DB, today(c), c.req.param('type') ?? '', await body(c)));
export const fixedHandler = async (c: C) => c.json(await service.saveFixed(c.env.DB, today(c), await body(c)));
export const groupHandler = async (c: C) => {
  const group = c.req.param('group') ?? '';
  if (!service.isSimpleGroup(group)) throw new BusinessError(404, 'Không tìm thấy đường dẫn này.');
  return c.json(await service.saveGroup(c.env.DB, today(c), group, await body(c)));
};
export const removeDayHoursHandler = async (c: C) => c.json(await service.removeDayHours(c.env.DB, today(c), c.req.param('date') ?? ''));
export const addTemplateHandler = async (c: C) => c.json(await service.saveTemplate(c.env.DB, today(c), null, await body(c)), 201);
export const editTemplateHandler = async (c: C) => c.json(await service.saveTemplate(c.env.DB, today(c), id(c), await body(c)));
export const addHolidayHandler = async (c: C) => c.json(await service.saveHoliday(c.env.DB, today(c), null, await body(c)), 201);
export const editHolidayHandler = async (c: C) => c.json(await service.saveHoliday(c.env.DB, today(c), id(c), await body(c)));
export const removeHolidayHandler = async (c: C) => c.json(await service.removeHoliday(c.env.DB, today(c), id(c)));
export const addRuleHandler = async (c: C) => c.json(await service.saveRule(c.env.DB, today(c), null, await body(c)), 201);
export const editRuleHandler = async (c: C) => c.json(await service.saveRule(c.env.DB, today(c), id(c), await body(c)));
export const stopRuleHandler = async (c: C) => c.json(await service.stopRule(c.env.DB, today(c), id(c)));
export const standingHandler = async (c: C) => c.json(await service.saveStanding(c.env.DB, today(c), id(c, PEOPLE_MESSAGES.notFound), await body(c)));
export const ownShiftHandler = async (c: C) => c.json(await service.saveOwnShift(c.env.DB, today(c), id(c, PEOPLE_MESSAGES.notFound), await body(c)));
