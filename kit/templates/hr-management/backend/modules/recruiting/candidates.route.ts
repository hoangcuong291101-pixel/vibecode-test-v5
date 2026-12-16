import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import {
  addApplicationSchema,
  candidateLabelsSchema,
  createActivitySchema,
  createCandidateSchema,
  moveApplicationSchema,
  rejectApplicationSchema,
  renameStageSchema,
  updateCandidateSchema,
} from "./candidates.schema";
import * as candidates from './candidates.controller';
import * as org from './org.controller';

export const pipelineStageRoutes = new Hono<AppEnv>()
  .get('/pipeline-stages', candidates.listStages)
  .patch('/pipeline-stages/:key', deferJsonValidation(renameStageSchema), candidates.renameStage);

export const applicationRoutes = new Hono<AppEnv>()
  .get('/applications/board', candidates.getBoard)
  .get('/applications', candidates.listApplications)
  .post('/applications/:id/move', deferJsonValidation(moveApplicationSchema), candidates.moveApplication)
  .post('/applications/:id/reject', deferJsonValidation(rejectApplicationSchema), candidates.rejectApplication)
  .post('/applications/:id/restore', validateEmptyBody, candidates.restoreApplication)
  .post('/applications/:id/seen', validateEmptyBody, candidates.markSeen);

export const candidateRoutes = new Hono<AppEnv>()
  .post('/candidates', deferJsonValidation(createCandidateSchema), candidates.createCandidate)
  .get('/candidates/:id', candidates.getCandidate)
  .patch('/candidates/:id', deferJsonValidation(updateCandidateSchema), candidates.updateCandidate)
  .delete('/candidates/:id', validateEmptyBody, candidates.deleteCandidate)
  .put('/candidates/:id/labels', deferJsonValidation(candidateLabelsSchema), candidates.setLabels)
  .post('/candidates/:id/applications', deferJsonValidation(addApplicationSchema), candidates.addApplication)
  .post('/candidates/:id/files', candidates.uploadFile)
  .get('/candidates/:id/activities', org.listCandidateActivities)
  .post('/candidates/:id/activities', deferJsonValidation(createActivitySchema), candidates.createActivity);
