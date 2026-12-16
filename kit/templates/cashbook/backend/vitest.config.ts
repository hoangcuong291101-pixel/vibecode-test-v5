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
              'modules/*/tests/{csv,period,recurrence,goals-calc,debts-calc}.test.ts',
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
              'modules/*/tests/{auth,account,files,team,signup-invitations,wallets,categories,transactions,recurring,budgets,goals,debts,reports}.test.ts',
            ],
            setupFiles: ['./core/tests/support/setup.ts'],
          },
        },
      ],
    },
  };
});
