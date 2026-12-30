import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    coverage: {
      include: [
        'src/core/**/*.ts',
        'src/server/**/*.ts',
        'src/client/store.ts',
        'src/client/sync.ts',
      ],
      exclude: ['src/server/db.ts'],
      reporter: ['text-summary', 'text'],
      thresholds: { statements: 95, branches: 88, functions: 95, lines: 95 },
    },
  },
});
