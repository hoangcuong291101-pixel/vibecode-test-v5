import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { convertToEmployeeSchema, employeeBodySchema } from "./employees.schema";
import * as employees from './employees.controller';

export const employeeRoutes = new Hono<AppEnv>()
  .get('/', employees.listEmployees)
  .post('/', deferJsonValidation(employeeBodySchema), employees.createEmployee)
  .get('/:id', employees.getEmployee)
  .patch('/:id', deferJsonValidation(employeeBodySchema), employees.updateEmployee)
  .delete('/:id', validateEmptyBody, employees.deleteEmployee)
  .post('/:id/files', employees.uploadFile);

export const employeeConvertRoutes = new Hono<AppEnv>()
  .post('/:id/convert', deferJsonValidation(convertToEmployeeSchema), employees.convertToEmployee);

export const employeeExportRoutes = new Hono<AppEnv>()
  .get('/employees.csv', employees.exportEmployees);
