// LAYER 2 · controllers: employee profiles (admin only).
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { today } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { PEOPLE_MESSAGES } from "./people.schema";
import { listPeople, savePerson } from './people.service';

export const listHandler = async (c: Context<AppEnv>) => c.json(await listPeople(c.env.DB, today(c)));
export const createHandler = async (c: Context<AppEnv>) =>
  c.json({ item: await savePerson(c.env.DB, today(c), await readObject(c.req), null) }, 201);
export const updateHandler = async (c: Context<AppEnv>) => {
  const id = pathId(c.req.param('id'));
  if (!id) throw new BusinessError(404, PEOPLE_MESSAGES.notFound);
  return c.json({ item: await savePerson(c.env.DB, today(c), await readObject(c.req), id) });
};
