import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    // Dry switch: no test may connect to a real network or read a key from the project's state folder (src/cli/live.ts).
    env: { TUAI_KERING: '1' },
  },
});
