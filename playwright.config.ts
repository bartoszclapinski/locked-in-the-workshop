import { defineConfig, devices } from '@playwright/test';

// Scenariusze E2E: jeden kontekst jako TV (1280×720), kolejne jako telefony (patrz agent test-writer).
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
