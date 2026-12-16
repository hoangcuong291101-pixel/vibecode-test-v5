// LAYER 2 · controllers: leave requests.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser, today } from "../staff-auth/index";
import { pathId } from '../../core/helpers/ids';
import { readObject } from "../../core/helpers/timesheet-input";
import { BusinessError } from '../../core/errors';
import { LEAVE_MESSAGES } from "./leave.schema";
import { cancelLeave, readLeave, requestLeave, reviewLeave } from './leave.service';

type C = Context<AppEnv>;
const leaveId = (c: C) => {
  const id = pathId(c.req.param('id'));
  if (!id) throw new BusinessError(404, LEAVE_MESSAGES.notFound);
  return id;
};
export const listHandler = async (c: C) => c.json(await readLeave(c.env.DB, today(c), currentUser(c)));
export const requestHandler = async (c: C) => c.json({ item: await requestLeave(c.env.DB, c.get('now'), currentUser(c), await readObject(c.req)) }, 201);
export const cancelHandler = async (c: C) => c.json({ item: await cancelLeave(c.env.DB, today(c), currentUser(c), leaveId(c)) });
export const reviewHandler = async (c: C) => c.json({ item: await reviewLeave(c.env.DB, c.get('now'), leaveId(c), await readObject(c.req)) });
