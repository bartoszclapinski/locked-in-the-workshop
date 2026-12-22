/**
 * Port of the game server of the E2E scenarios. `npm run test:e2e` runs parts of the scenarios at the same time, each
 * with its own server, and gives every part its own port; one part alone, as `npm run test:e2e:serial`, uses 3100.
 */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3100);
