import { defineConfig, devices } from '@playwright/test';
import { TEST_SEED } from './src/shared/rooms/testCodes';
import { E2E_PORT } from './tests/e2e/e2ePort';

// E2E scenarios: one context as the TV (1280×720), the others as phones (see the test-writer agent).
// The game runs on its own port so a running `npm run dev` (port 3000) does not get in the way.

// The server below inherits the terminal. A folder of saves forgotten there must not be read or overwritten by the tests.
delete process.env.SAVES_DIR;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: 'retain-on-failure',
    // The TV is drawn by the graphics card, as at home. Without it Chromium draws with the processor, at a higher
    // priority than the server of the game, which then stands still for up to 2 seconds. No card: as before.
    // Sound waits for a click, as in Chrome at home: every scenario runs without sound unless it clicks or presses a key.
    // `user-gesture-required` would not do: it locks only audio and video elements, and lets Web Audio start at once.
    launchOptions: { args: ['--enable-gpu', '--autoplay-policy=document-user-activation-required'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // `npm run test:e2e` builds the pages once for all its parts, so that no part empties `dist/` under another one.
    command: process.env.E2E_PREBUILT ? 'npx tsx src/server/main.ts --prod' : 'npm run start',
    // A fixed address for the QR code, so the tests do not depend on the network of this machine.
    // Short waiting times, because every scenario waits until the seats of the previous one end.
    env: {
      PORT: String(E2E_PORT),
      LAN_IP: '192.168.1.20',
      LOBBY_SEAT_MS: '4000',
      GAME_SEATS_MS: '4000',
      // So that the tests know the codes, see `codeOn` in `tests/e2e/pages.ts`.
      GAME_SEED: String(TEST_SEED),
      // A test run never opens a window on this computer.
      OPEN_BROWSER: '0',
    },
    url: `http://localhost:${E2E_PORT}/tv/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
