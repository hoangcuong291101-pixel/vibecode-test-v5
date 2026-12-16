import { idParam, type Ctx } from '../../core/helpers/request';
import { parseId } from '../../core/helpers/validation';
import { getAccess } from "../team-workspace/index";
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import * as orgService from './org.service';
import * as activitiesService from './activities.service';
import type {
  DefaultCriteriaInput,
  DepartmentInput,
  EmailTemplateInput,
  UpdateSettingsInput,
} from "./hr-org.schema";

export async function getSettings(c: Ctx) {
  return c.json(await orgService.getSettings(getAccess(c)));
}

export async function updateSettings(c: DeferredJsonCtx<UpdateSettingsInput>) {
  return c.json(await orgService.updateSettings(getAccess(c), c.req.valid('json')));
}

export async function listDefaultCriteria(c: Ctx) {
  return c.json(await orgService.listDefaultCriteria(getAccess(c)));
}

export async function replaceDefaultCriteria(c: DeferredJsonCtx<DefaultCriteriaInput>) {
  return c.json(await orgService.replaceDefaultCriteria(getAccess(c), c.req.valid('json')));
}

export async function listDepartments(c: Ctx) {
  return c.json(await orgService.listDepartments(getAccess(c)));
}

export async function createDepartment(c: DeferredJsonCtx<DepartmentInput>) {
  return c.json(await orgService.createDepartment(getAccess(c), c.req.valid('json')), 201);
}

export async function updateDepartment(c: DeferredJsonCtx<DepartmentInput>) {
  return c.json(await orgService.updateDepartment(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteDepartment(c: Ctx) {
  await orgService.deleteDepartment(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function listEmailTemplates(c: Ctx) {
  return c.json(await orgService.listEmailTemplates(getAccess(c)));
}

export async function createEmailTemplate(c: DeferredJsonCtx<EmailTemplateInput>) {
  return c.json(await orgService.createEmailTemplate(getAccess(c), c.req.valid('json')), 201);
}

export async function updateEmailTemplate(c: DeferredJsonCtx<EmailTemplateInput>) {
  return c.json(await orgService.updateEmailTemplate(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteEmailTemplate(c: Ctx) {
  await orgService.deleteEmailTemplate(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function listRecentActivities(c: Ctx) {
  return c.json(await activitiesService.listRecentActivities(getAccess(c)));
}

export async function listCandidateActivities(c: Ctx) {
  return c.json(
    await activitiesService.listCandidateActivities(
      getAccess(c),
      parseId(idParam(c), 'Không tìm thấy ứng viên này.'),
    ),
  );
}
