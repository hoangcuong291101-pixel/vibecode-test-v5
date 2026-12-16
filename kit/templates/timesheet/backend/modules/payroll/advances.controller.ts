// LAYER 2 · controllers: salary advances.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser, today } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { ADVANCE_MESSAGES } from "./advances.schema";
import { approveAdvance, cancelAdvance, readAdvances, rejectAdvance, requestAdvance } from './advances.service';

type C = Context<AppEnv>;
const advanceId = (c: C) => {
  const id = pathId(c.req.param('id'));
  if (!id) throw new BusinessError(404, ADVANCE_MESSAGES.notFound);
  return id;
};
export const listHandler = async (c: C) => c.json(await readAdvances(c.env.DB, today(c), currentUser(c)));
export const requestHandler = async (c: C) => c.json({ item: await requestAdvance(c.env.DB, c.get('now'), currentUser(c), await readObject(c.req)) }, 201);
export const cancelHandler = async (c: C) => c.json({ item: await cancelAdvance(c.env.DB, today(c), currentUser(c), advanceId(c)) });
export const approveHandler = async (c: C) => c.json({ item: await approveAdvance(c.env.DB, c.get('now'), advanceId(c)) });
export const rejectHandler = async (c: C) => c.json({ item: await rejectAdvance(c.env.DB, c.get('now'), advanceId(c), await readObject(c.req)) });
