import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as labels from './labels.controller';
import * as myTasks from './my-tasks.controller';
import * as statuses from './statuses.controller';
import * as tasks from './task.controller';
import { deferJsonValidation, validateRequestJson, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { createTaskSchema, updateTaskSchema } from './tasks.schema';
import { addSubtaskSchema, updateSubtaskSchema } from './subtasks.schema';
import { addCommentSchema, editCommentSchema } from './comments.schema';
import { createLabelSchema, updateLabelSchema } from './labels.schema';
import { createStatusSchema, updateStatusSchema } from './statuses.schema';

export const taskPersonalRoutes = new Hono<AppEnv>()
  .get('/my-tasks', myTasks.myTasks)
  .get('/search', myTasks.search);

export const taskScopedRoutes = new Hono<AppEnv>()
  .get('/workspace/statuses', statuses.listStatuses)
  .post('/workspace/statuses', deferJsonValidation(createStatusSchema), statuses.createStatus)
  .patch('/workspace/statuses/:id', deferJsonValidation(updateStatusSchema), statuses.updateStatus)
  .delete('/workspace/statuses/:id', validateEmptyBody, statuses.deleteStatus)
  .get('/tasks', tasks.listTasks)
  .post('/tasks', validateRequestJson(createTaskSchema), tasks.createTask)
  .get('/tasks/:id', tasks.getTask)
  .patch('/tasks/:id', deferJsonValidation(updateTaskSchema), tasks.updateTask)
  .delete('/tasks/:id', validateEmptyBody, tasks.deleteTask)
  .post('/tasks/:id/subtasks', deferJsonValidation(addSubtaskSchema), tasks.addSubtask)
  .get('/tasks/:id/comments', tasks.listComments)
  .post('/tasks/:id/comments', deferJsonValidation(addCommentSchema), tasks.addComment)
  .patch('/subtasks/:id', deferJsonValidation(updateSubtaskSchema), tasks.updateSubtask)
  .delete('/subtasks/:id', validateEmptyBody, tasks.deleteSubtask)
  .patch('/comments/:id', deferJsonValidation(editCommentSchema), tasks.editComment)
  .delete('/comments/:id', validateEmptyBody, tasks.deleteComment)
  .get('/labels', labels.listLabels)
  .post('/labels', deferJsonValidation(createLabelSchema), labels.createLabel)
  .patch('/labels/:id', deferJsonValidation(updateLabelSchema), labels.updateLabel)
  .delete('/labels/:id', validateEmptyBody, labels.deleteLabel);
