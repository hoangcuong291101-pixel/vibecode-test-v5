import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateEmptyBody } from '../../core/middleware/validate.middleware';
import * as files from './file.controller';

export const documentRoutes = new Hono<AppEnv>()
  .get('/documents/:id', files.getFile);

export const workspaceDocumentRoutes = new Hono<AppEnv>()
  .delete('/documents/:id', validateEmptyBody, files.deleteFile);
