import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as files from './file.controller';
import { validateEmptyBody } from '../../core/middleware/validate.middleware';

export const fileRoutes = new Hono<AppEnv>()
  .post('/uploads', files.upload)
  .get('/files/:id', files.getFile)
  .delete('/files/:id', validateEmptyBody, files.deleteFile);
