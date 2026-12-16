import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import {
  createInterviewSchema,
  createTaskSchema,
  submitScorecardSchema,
  updateInterviewSchema,
  updateTaskSchema,
} from "./interviews.schema";
import * as interviews from './interviews.controller';

export const interviewRoutes = new Hono<AppEnv>()
  .get('/', interviews.listInterviews)
  .post('/', deferJsonValidation(createInterviewSchema), interviews.createInterview)
  .patch('/:id', deferJsonValidation(updateInterviewSchema), interviews.updateInterview)
  .post('/:id/cancel', validateEmptyBody, interviews.cancelInterview)
  .put('/:id/scorecard', deferJsonValidation(submitScorecardSchema), interviews.submitScorecard);

export const taskRoutes = new Hono<AppEnv>()
  .post('/', deferJsonValidation(createTaskSchema), interviews.createTask)
  .patch('/:id', deferJsonValidation(updateTaskSchema), interviews.updateTask)
  .delete('/:id', validateEmptyBody, interviews.deleteTask);

export const myTaskRoutes = new Hono<AppEnv>()
  .get('/', interviews.listMyTasks);

export const candidateInterviewRoutes = new Hono<AppEnv>()
  .get('/:id/scorecards', interviews.getCandidateScorecards)
  .get('/:id/tasks', interviews.listCandidateTasks);
