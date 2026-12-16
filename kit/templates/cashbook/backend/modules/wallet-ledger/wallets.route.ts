import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createWalletSchema, updateWalletSchema } from './wallets.schema';
import {
  createWalletHandler,
  deleteWalletHandler,
  listWalletsHandler,
  updateWalletHandler,
} from './wallets.controller';

export const walletRoutes = new Hono<AppEnv>()
  .get('/wallets', listWalletsHandler)
  .post('/wallets', validateJson(createWalletSchema), createWalletHandler)
  .patch('/wallets/:id', validateJson(updateWalletSchema), updateWalletHandler)
  .delete('/wallets/:id', deleteWalletHandler);
