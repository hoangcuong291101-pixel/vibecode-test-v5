import { type Ctx } from '../../core/helpers/request';
import { getAccess } from "../team-workspace/index";
import * as reportsService from './reports.service';
import { toVnDate } from "./vn-time";

export async function getOverview(c: Ctx) {
  return c.json(await reportsService.getOverviewReport(getAccess(c)));
}

export async function search(c: Ctx) {
  return c.json(await reportsService.quickSearch(getAccess(c), c.req.query('q') ?? ''));
}

export async function exportCandidates(c: Ctx) {
  const csv = await reportsService.exportCandidatesCsv(getAccess(c), {
    jobId: c.req.query('jobId'),
    stage: c.req.query('stage'),
    status: c.req.query('status'),
  });
  const dateStr = toVnDate();
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="ung-vien-${dateStr}.csv"`,
    },
  });
}
