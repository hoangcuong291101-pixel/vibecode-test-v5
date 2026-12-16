import { idParam, type Ctx } from '../../core/helpers/request';
import { createR2Storage } from '../../core/lib/r2-storage';
import * as publicService from './public-apply.service';

export async function getCareers(c: Ctx) {
  return c.json(await publicService.getCareersPage(c.env.DB, idParam(c, 'slug')));
}

export async function getJob(c: Ctx) {
  return c.json(await publicService.getPublicJob(c.env.DB, idParam(c, 'slug'), idParam(c, 'jobId')));
}

export async function applyJob(c: Ctx) {
  const result = await publicService.submitPublicApplication(
    c.env.DB,
    createR2Storage(c.env.FILES),
    idParam(c, 'slug'),
    idParam(c, 'jobId'),
    c.req.raw,
    () => c.req.parseBody({ all: true }),
  );
  return c.json(result, 201);
}
