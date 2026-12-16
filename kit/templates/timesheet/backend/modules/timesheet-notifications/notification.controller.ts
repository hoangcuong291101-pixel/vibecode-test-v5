// LAYER 2 · controllers: notifications.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { currentUser } from "../staff-auth/index";
import { getInbox, readAllNotices, readNotice } from './notification.service';

export const listHandler = async (c: Context<AppEnv>) => c.json(await getInbox(c.env.DB, currentUser(c)));
export const readHandler = async (c: Context<AppEnv>) => c.json(await readNotice(c.env.DB, currentUser(c), c.req.param('id') ?? ''));
export const readAllHandler = async (c: Context<AppEnv>) => { await readAllNotices(c.env.DB, currentUser(c)); return c.json({ ok: true }); };
