import { idParam, type Ctx } from '../../core/helpers/request';
import { parseId } from '../../core/helpers/validation';
import { getAccess } from "../team-workspace/index";
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import * as candidatesService from './candidates.service';
import * as activitiesService from './activities.service';
import type {
  AddApplicationInput,
  CandidateLabelsInput,
  CreateActivityInput,
  CreateCandidateInput,
  MoveApplicationInput,
  RejectApplicationInput,
  RenameStageInput,
  UpdateCandidateInput,
} from "./candidates.schema";

export async function listStages(c: Ctx) {
  return c.json(await candidatesService.listPipelineStages(getAccess(c)));
}

export async function renameStage(c: DeferredJsonCtx<RenameStageInput>) {
  return c.json(await candidatesService.renamePipelineStage(getAccess(c), idParam(c, 'key'), c.req.valid('json')));
}

export async function getBoard(c: Ctx) {
  return c.json(
    await candidatesService.getBoard(getAccess(c), {
      jobId: c.req.query('jobId'),
      q: c.req.query('q'),
      mine: c.req.query('mine'),
      source: c.req.query('source'),
      label: c.req.query('label'),
      status: c.req.query('status'),
    }),
  );
}

export async function listApplications(c: Ctx) {
  return c.json(
    await candidatesService.listApplications(getAccess(c), {
      jobId: c.req.query('jobId'),
      stage: c.req.query('stage'),
      source: c.req.query('source'),
      label: c.req.query('label'),
      status: c.req.query('status'),
      q: c.req.query('q'),
      page: c.req.query('page'),
    }),
  );
}

export async function moveApplication(c: DeferredJsonCtx<MoveApplicationInput>) {
  return c.json(await candidatesService.moveApplication(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function rejectApplication(c: DeferredJsonCtx<RejectApplicationInput>) {
  return c.json(await candidatesService.rejectApplication(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function restoreApplication(c: Ctx) {
  return c.json(await candidatesService.restoreApplication(getAccess(c), idParam(c)));
}

export async function markSeen(c: Ctx) {
  return c.json(await candidatesService.markSeen(getAccess(c), idParam(c)));
}

export async function getCandidate(c: Ctx) {
  return c.json(await candidatesService.getCandidateDetail(getAccess(c), idParam(c)));
}

export async function createCandidate(c: DeferredJsonCtx<CreateCandidateInput>) {
  return c.json(await candidatesService.createCandidate(getAccess(c), c.req.valid('json')), 201);
}

export async function updateCandidate(c: DeferredJsonCtx<UpdateCandidateInput>) {
  return c.json(await candidatesService.updateCandidate(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteCandidate(c: Ctx) {
  await candidatesService.deleteCandidate(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function setLabels(c: DeferredJsonCtx<CandidateLabelsInput>) {
  return c.json(await candidatesService.setCandidateLabels(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function addApplication(c: DeferredJsonCtx<AddApplicationInput>) {
  return c.json(await candidatesService.addApplicationToCandidate(getAccess(c), idParam(c), c.req.valid('json')), 201);
}

export async function uploadFile(c: Ctx) {
  return c.json(
    await candidatesService.uploadCandidateFile(
      getAccess(c),
      idParam(c),
      c.req.raw,
      () => c.req.parseBody({ all: true }),
    ),
    201,
  );
}

export async function createActivity(c: DeferredJsonCtx<CreateActivityInput>) {
  const access = getAccess(c);
  const candidateId = parseId(idParam(c), 'Không tìm thấy ứng viên này.');
  const input = c.req.valid('json')();
  return c.json(await activitiesService.createCandidateActivity(access, candidateId, input), 201);
}
