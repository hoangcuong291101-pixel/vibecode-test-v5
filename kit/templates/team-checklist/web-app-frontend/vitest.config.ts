import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['core/tests/**/*.test.ts', 'modules/*/tests/**/*.test.ts', 'submodules/*/tests/**/*.test.ts'],
  },
});

