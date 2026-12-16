import { idParam, type Ctx } from '../../core/helpers/request';
import { getAccess } from "../team-workspace/index";
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import * as interviewsService from './interviews.service';
import type {
  CreateInterviewInput,
  CreateTaskInput,
  SubmitScorecardInput,
  UpdateInterviewInput,
  UpdateTaskInput,
} from "./interviews.schema";

export async function listInterviews(c: Ctx) {
  return c.json(
    await interviewsService.listInterviews(getAccess(c), {
      from: c.req.query('from'),
      to: c.req.query('to'),
      mine: c.req.query('mine'),
    }),
  );
}

export async function createInterview(c: DeferredJsonCtx<CreateInterviewInput>) {
  return c.json(await interviewsService.createInterview(getAccess(c), c.req.valid('json')), 201);
}

export async function updateInterview(c: DeferredJsonCtx<UpdateInterviewInput>) {
  return c.json(await interviewsService.updateInterview(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function cancelInterview(c: Ctx) {
  return c.json(await interviewsService.cancelInterview(getAccess(c), idParam(c)));
}

export async function getCandidateScorecards(c: Ctx) {
  return c.json(await interviewsService.getCandidateScorecards(getAccess(c), idParam(c)));
}

export async function submitScorecard(c: DeferredJsonCtx<SubmitScorecardInput>) {
  return c.json(await interviewsService.submitScorecard(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function listMyTasks(c: Ctx) {
  return c.json(await interviewsService.listMyTasks(getAccess(c), c.req.query('scope')));
}

export async function listCandidateTasks(c: Ctx) {
  return c.json(await interviewsService.listCandidateTasks(getAccess(c), idParam(c)));
}

export async function createTask(c: DeferredJsonCtx<CreateTaskInput>) {
  return c.json(await interviewsService.createTask(getAccess(c), c.req.valid('json')), 201);
}

export async function updateTask(c: DeferredJsonCtx<UpdateTaskInput>) {
  return c.json(await interviewsService.updateTask(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteTask(c: Ctx) {
  await interviewsService.deleteTask(getAccess(c), idParam(c));
  return c.json({ ok: true });
}
