import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import {
  defaultCriteriaSchema,
  departmentSchema,
  emailTemplateSchema,
  updateSettingsSchema,
} from "./hr-org.schema";
import * as org from './org.controller';

export const settingsRoutes = new Hono<AppEnv>()
  .get('/settings', org.getSettings)
  .patch('/settings', deferJsonValidation(updateSettingsSchema), org.updateSettings);

export const defaultCriteriaRoutes = new Hono<AppEnv>()
  .get('/default-criteria', org.listDefaultCriteria)
  .put('/default-criteria', deferJsonValidation(defaultCriteriaSchema), org.replaceDefaultCriteria);

export const departmentRoutes = new Hono<AppEnv>()
  .get('/departments', org.listDepartments)
  .post('/departments', deferJsonValidation(departmentSchema), org.createDepartment)
  .patch('/departments/:id', deferJsonValidation(departmentSchema), org.updateDepartment)
  .delete('/departments/:id', validateEmptyBody, org.deleteDepartment);

export const emailTemplateRoutes = new Hono<AppEnv>()
  .get('/email-templates', org.listEmailTemplates)
  .post('/email-templates', deferJsonValidation(emailTemplateSchema), org.createEmailTemplate)
  .patch('/email-templates/:id', deferJsonValidation(emailTemplateSchema), org.updateEmailTemplate)
  .delete('/email-templates/:id', validateEmptyBody, org.deleteEmailTemplate);

export const recentActivityRoutes = new Hono<AppEnv>()
  .get('/activities/recent', org.listRecentActivities);
