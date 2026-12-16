import { idParam, type Ctx } from '../../core/helpers/request';
import { getAccess } from "../team-workspace/index";
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import * as employeesService from './employees.service';
import { toVnDate } from "../recruiting/index";
import type { ConvertToEmployeeInput, EmployeeBodyInput } from "./employees.schema";

export async function listEmployees(c: Ctx) {
  return c.json(
    await employeesService.listEmployees(getAccess(c), {
      departmentId: c.req.query('departmentId'),
      status: c.req.query('status'),
      contractType: c.req.query('contractType'),
      q: c.req.query('q'),
      page: c.req.query('page'),
    }),
  );
}

export async function getEmployee(c: Ctx) {
  return c.json(await employeesService.getEmployee(getAccess(c), idParam(c)));
}

export async function createEmployee(c: DeferredJsonCtx<EmployeeBodyInput>) {
  return c.json(await employeesService.createEmployee(getAccess(c), c.req.valid('json')), 201);
}

export async function updateEmployee(c: DeferredJsonCtx<EmployeeBodyInput>) {
  return c.json(await employeesService.updateEmployee(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteEmployee(c: Ctx) {
  await employeesService.deleteEmployee(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function uploadFile(c: Ctx) {
  return c.json(
    await employeesService.uploadEmployeeFile(
      getAccess(c),
      idParam(c),
      c.req.raw,
      () => c.req.parseBody({ all: true }),
    ),
    201,
  );
}

export async function convertToEmployee(c: DeferredJsonCtx<ConvertToEmployeeInput>) {
  return c.json(await employeesService.convertApplicationToEmployee(getAccess(c), idParam(c), c.req.valid('json')), 201);
}

export async function exportEmployees(c: Ctx) {
  const csv = await employeesService.exportEmployeesCsv(getAccess(c));
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="nhan-su-${toVnDate()}.csv"`,
    },
  });
}
