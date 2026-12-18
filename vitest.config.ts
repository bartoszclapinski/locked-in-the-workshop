import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'src/**/*.test.ts',
      'content/**/*.test.ts',
      'tests/integration/**/*.test.ts',
      'tests/tooling/**/*.test.ts',
    ],
    environment: 'node',
  },
});
