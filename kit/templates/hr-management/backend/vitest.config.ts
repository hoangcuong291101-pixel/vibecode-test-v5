import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./db/migrations');
  return {
    test: {
      projects: [
        {
          test: {
            name: 'unit',
            environment: 'node',
            include: [
              'core/tests/unit/**/*.test.ts',
              'modules/*/tests/*-schema*.test.ts',
              'modules/*/tests/*.unit.test.ts',
              'submodules/*/tests/*.unit.test.ts',
            ],
          },
        },
        {
          plugins: [
            cloudflareTest({
              wrangler: { configPath: './wrangler.jsonc' },
              miniflare: { bindings: { MIGRATIONS: migrations } },
            }),
          ],
          test: {
            name: 'routes',
            maxWorkers: 2,
            include: [
              'core/tests/routes/**/*.test.ts',
              'modules/*/tests/*-examples.test.ts',
              'modules/*/tests/{auth,account,files,team,signup-invitations}.test.ts',
              'modules/*/tests/{candidates-kanban,jobs-public,org,reports,interviews-scorecards,employees,hr-flow,documents}.test.ts',
              'submodules/*/tests/workspace-invite-codes.test.ts',
            ],
            setupFiles: ['./core/tests/support/setup.ts'],
          },
        },
      ],
    },
  };
});
