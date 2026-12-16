import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { createLabelSchema, updateLabelSchema } from "./labels.schema";
import * as labels from './labels.controller';

export const labelRoutes = new Hono<AppEnv>()
  .get('/labels', labels.listLabels)
  .post('/labels', deferJsonValidation(createLabelSchema), labels.createLabel)
  .patch('/labels/:id', deferJsonValidation(updateLabelSchema), labels.updateLabel)
  .delete('/labels/:id', validateEmptyBody, labels.deleteLabel);
