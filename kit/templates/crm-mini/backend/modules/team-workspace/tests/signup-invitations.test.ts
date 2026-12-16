import { env } from 'cloudflare:workers';

import { expect, it } from 'vitest';
import { makeScenario, sendJson, userId } from '../../../core/tests/support/team-helpers';

it('rate limits invitation lookup at 60 requests per minute with 429', async () => {
  const s = await makeScenario();
  const ownerId = await userId(s.owner);
  const minute = Math.floor(Date.now() / 60000);
  await env.DB.prepare(
    `INSERT INTO invitation_lookup_limits (user_id, minute, queries) VALUES (?, ?, 59)
     ON CONFLICT (user_id) DO UPDATE SET minute = excluded.minute, queries = 59`,
  ).bind(ownerId, minute).run();

  const ok = await sendJson(s.owner, 'POST', '/api/workspace/invitations/lookup', { username: s.member }, s.ws);
  expect(ok.status).toBe(200);

  const limited = await sendJson(s.owner, 'POST', '/api/workspace/invitations/lookup', { username: s.member }, s.ws);
  expect(limited).toEqual({
    status: 429,
    body: { error: 'Bạn tra cứu quá nhanh. Hãy thử lại sau.' },
  });
});
