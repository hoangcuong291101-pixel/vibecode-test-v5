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
              'modules/*/tests/*.unit.test.ts',
              'modules/*/tests/*-schema*.test.ts',
              'submodules/*/tests/*.unit.test.ts',
            ],
          },
        },
        {
          plugins: [
            {
              name: 'sql-as-text',
              transform: (code: string, id: string) =>
                id.endsWith('.sql') ? `export default ${JSON.stringify(code)};` : undefined,
            },
            cloudflareTest({
              wrangler: { configPath: './wrangler.jsonc' },
              miniflare: { bindings: { MIGRATIONS: migrations, APP_NOW: '2026-12-09T08:15', TEST_MODE: '1' } },
            }),
          ],
          test: {
            name: 'routes',
            maxWorkers: 2,
            include: [
              'core/tests/routes/**/*.test.ts',
              'modules/*/tests/**/*.test.ts',
            ],
            exclude: [
              'modules/*/tests/*.unit.test.ts',
              'modules/*/tests/*-schema*.test.ts',
              // Shared auth route tests: timesheet never mounts the shared sign-up/sign-in routes (staff-auth covers sign-in).
              'modules/auth/tests/auth.test.ts',
            ],
            setupFiles: ['./core/tests/support/setup.ts'],
          },
        },
      ],
    },
  };
});
