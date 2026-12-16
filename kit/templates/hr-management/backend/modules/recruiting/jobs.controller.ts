import { idParam, type Ctx } from '../../core/helpers/request';
import { getAccess } from "../team-workspace/index";
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import * as jobsService from './jobs.service';
import type { JobBodyInput, JobMembersInput, JobStatusInput } from "./jobs.schema";

export async function listJobs(c: Ctx) {
  return c.json(
    await jobsService.listJobs(getAccess(c), {
      status: c.req.query('status'),
      departmentId: c.req.query('departmentId'),
      q: c.req.query('q'),
    }),
  );
}

export async function getJob(c: Ctx) {
  return c.json(await jobsService.getJob(getAccess(c), idParam(c)));
}

export async function createJob(c: DeferredJsonCtx<JobBodyInput>) {
  return c.json(await jobsService.createJob(getAccess(c), c.req.valid('json')), 201);
}

export async function updateJob(c: DeferredJsonCtx<JobBodyInput>) {
  return c.json(await jobsService.updateJob(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function changeStatus(c: DeferredJsonCtx<JobStatusInput>) {
  return c.json(await jobsService.changeJobStatus(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function updateMembers(c: DeferredJsonCtx<JobMembersInput>) {
  return c.json(await jobsService.updateJobMembers(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteJob(c: Ctx) {
  await jobsService.deleteJob(getAccess(c), idParam(c));
  return c.json({ ok: true });
}
