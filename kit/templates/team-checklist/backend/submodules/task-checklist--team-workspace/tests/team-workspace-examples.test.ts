// Layer 2: every row of template_dev/features/team-workspace.md "Examples" (team-checklist variant) through the routes.
import { describe, expect, it } from 'vitest';

import { makeScenario, sendJson } from '../../../core/tests/support/team-helpers';

describe('X-Workspace-Id header', () => {

  it('extra keys in the body never pick the workspace or the caller', async () => {
    const s = await makeScenario();
    const foreign = (await sendJson(s.outsider, 'POST', '/api/workspaces', { name: 'Riêng' })).body.id;
    const created = await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Việc', workspaceId: foreign, creatorId: 1 }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body.workspaceId).toBe(s.ws);
  });
});
