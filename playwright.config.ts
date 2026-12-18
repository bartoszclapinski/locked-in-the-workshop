import { defineConfig, devices } from '@playwright/test';

// E2E scenarios: one context as the TV (1280×720), the others as phones (see the test-writer agent).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000/tv/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
