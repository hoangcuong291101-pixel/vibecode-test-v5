import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CreateWalletInput, UpdateWalletInput } from './wallets.schema';
import { createWallet, deleteWallet, listWallets, updateWallet } from './wallets.service';

export async function listWalletsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const includeGoals = c.req.query('includeGoals') === '1';
  return c.json(await listWallets(c.env.DB, userId, includeGoals));
}

export async function createWalletHandler(c: JsonCtx<CreateWalletInput>) {
  const userId = getCurrentUserId(c)!;
  const wallet = await createWallet(c.env.DB, userId, c.req.valid('json'));
  return c.json(wallet, 201);
}

export async function updateWalletHandler(c: JsonCtx<UpdateWalletInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy ví này.');
  const wallet = await updateWallet(c.env.DB, userId, id, c.req.valid('json'));
  return c.json(wallet);
}

export async function deleteWalletHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy ví này.');
  await deleteWallet(c.env.DB, userId, id);
  return c.json({ ok: true });
}
