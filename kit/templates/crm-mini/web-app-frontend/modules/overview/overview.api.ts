import type { OverviewResponse, OverviewScope } from 'backend/contract';
import { request, toQuery } from '../../core/api/client';

export const getOverview = (workspaceId: number, scope: OverviewScope = 'team') =>
  request<OverviewResponse>('GET', `/workspace/overview${toQuery({ scope })}`, undefined, { workspaceId });
