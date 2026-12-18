import { defineConfig, devices } from '@playwright/test';

// E2E scenarios: one context as the TV (1280×720), the others as phones (see the test-writer agent).
// The game runs on its own port so a running `npm run dev` (port 3000) does not get in the way.
const E2E_PORT = 3100;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start',
    env: { PORT: String(E2E_PORT) },
    url: `http://localhost:${E2E_PORT}/tv/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
