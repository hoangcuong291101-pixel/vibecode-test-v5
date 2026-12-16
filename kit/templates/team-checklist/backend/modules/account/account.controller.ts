// LAYER 2 · controllers: the signed-in person's account and profile pictures.
import { createR2Storage } from '../../core/lib/r2-storage';
import * as accountService from './account.service';
import { readSessionToken } from '../../core/lib/session-cookie';
import { currentUser } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import type { ChangePasswordInput, ProfileInput } from './account.schema';
import type { SetAvatarInput } from '../file-upload/index';

export async function updateProfile(c: JsonCtx<ProfileInput>) {
  return c.json(await accountService.updateProfile(c.env.DB, currentUser(c), c.req.valid('json')));
}

export async function changePassword(c: JsonCtx<ChangePasswordInput>) {
  await accountService.changePassword(c.env.DB, currentUser(c), readSessionToken(c), c.req.valid('json'));
  return c.json({ ok: true });
}

export async function setAvatar(c: JsonCtx<SetAvatarInput>) {
  return c.json(await accountService.setAvatar(c.env.DB, createR2Storage(c.env.FILES), currentUser(c), c.req.valid('json')));
}

export async function removeAvatar(c: Ctx) {
  return c.json(await accountService.removeAvatar(c.env.DB, createR2Storage(c.env.FILES), currentUser(c)));
}
