import { fileURLToPath } from 'node:url';
import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { plateLines } from '../../src/client/tv/plateLines';
import { PLATE_LINE, plateLineBoxes } from '../../src/client/tv/plateLinesLayout';
import { loadAdventures } from '../../src/server/adventureFile';
import { createGameServer, type GameServer } from '../../src/server/gameServer';
import { PLATES_ADVENTURE_DIR, TEST_LAN_ADDRESS, TEST_ROOM } from '../../src/server/testServer';
import type { TvPlateGroup } from '../../src/shared/game/plates';
import type { TvPlayer, TvView } from '../../src/shared/game/tvView';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import {
  NO_HURRY,
  STRIP,
  WITHIN_A_SECOND,
  changedPixels,
  countPixels,
  drawn,
  edgesOf,
  elfPlace,
  expectNoProblems,
  openTv,
  openTvPage,
  picture,
  startedPair,
  takesTaps,
  walk,
  type Part,
} from './pages';

// Pressure plates. No room of the family has them yet, so these tests have their own server with a test adventure, like
// `adventure.spec.ts`.

const PORT = 3102;
const DIST_DIR = fileURLToPath(new URL('../../dist', import.meta.url));
/** As in `playwright.config.ts`: every test waits until the seats of the previous one end. */
const SEAT_MS = 4000;

test.use({ baseURL: `http://localhost:${PORT}` });

let server: GameServer;
test.beforeAll(async () => {
  server = await createGameServer({
    ...{ port: PORT, host: '0.0.0.0', room: TEST_ROOM, lanAddress: TEST_LAN_ADDRESS, distDir: DIST_DIR },
    adventures: loadAdventures(PLATES_ADVENTURE_DIR),
    seatLimits: { lobbyMs: SEAT_MS, gameMs: SEAT_MS },
  });
});
test.afterAll(() => server.close());

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const plateStates = (tv: Page): Promise<(string | undefined)[]> =>
  tv
    .getByTestId('tv-plate')
    .evaluateAll((plates) => plates.map((plate) => (plate as HTMLElement).dataset.state));
const expectStates = (tv: Page, states: string[], limit = {}): Promise<void> =>
  expect.poll(() => plateStates(tv), limit).toEqual(states);
const expectLines = (tv: Page, lines: string[], limit = {}): Promise<void> =>
  expect(tv.getByTestId('tv-plates-line')).toHaveText(lines, limit);

async function expectPlateCard(phone: Page, title: string, full: number, all: number): Promise<void> {
  await expect(phone.getByTestId('plate-title')).toBeVisible();
  await expect(phone.getByTestId('plate-title')).toHaveText(title);
  await expect(phone.locator('.plate-square:visible')).toHaveCount(all);
  await expect(phone.locator('.plate-square-full:visible')).toHaveCount(full);
}

/** The yellow of a plate that waits for an elf, as in `plateShapes.ts`. */
const SHINING = '#ddb13a';
/** The middle of the tile (1, 2) of the first room, with the first plate. */
const FIRST_PLATE = { x: 568, y: 332 };
const FIRST_PLATE_PART: Part = { x: FIRST_PLATE.x - 36, y: FIRST_PLATE.y - 18, width: 72, height: 36 };
/** The Strongman on his starting tile (2, 5). */
const STRONGMAN_AT_START = elfPlace(472, 428);

test('two players hold the plates, then step on two together, and leave both rooms', async ({ browser }) => {
  test.setTimeout(90_000);
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);

  await test.step('two plates shine, and the third one is dark', async () => {
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'test-hold');
    await expectStates(tv, ['shining', 'shining', 'dark']);
    await expectLines(tv, []);
    await drawn(tv);
    expect(await countPixels(tv, FIRST_PLATE_PART, SHINING)).toBeGreaterThan(600);
  });
  const wholeElf = await countPixels(tv, STRONGMAN_AT_START, elfColors.strongman.css);
  expect(wholeElf).toBeGreaterThan(300);

  await test.step('the first player is told to stay, and is drawn over the plate', async () => {
    await walk(ola, 'nw', 'ne', 'ne', 'ne');
    await expectStates(tv, ['occupied', 'shining', 'dark']);
    await expectLines(tv, ['Płyty 1 / 2']);
    await expectPlateCard(ola, 'Stoisz na płycie', 1, 2);
    await expect(kuba.getByTestId('plate-title')).toBeHidden();
    const onPlate = elfPlace(FIRST_PLATE.x, FIRST_PLATE.y);
    // The elf slides to the plate for a moment.
    await expect
      .poll(async () => Math.abs((await countPixels(tv, onPlate, elfColors.strongman.css)) - wholeElf))
      .toBeLessThan(0.03 * wholeElf);
    expect(await countPixels(tv, FIRST_PLATE_PART, SHINING)).toBe(0);
  });

  await test.step('both hold, and the door opens without any other request', async () => {
    await walk(kuba, 'se', 'se', 'ne', 'ne', 'ne');
    await expectLines(tv, ['Płyty 2 / 2', 'Trzymajcie 3 s']);
    await expectStates(tv, ['done', 'done', 'done']);
    await expectLines(tv, []);
    for (const phone of [ola, kuba]) {
      await expect(phone.getByTestId('toast')).toHaveText('Jest prąd! Drzwi są otwarte.', WITHIN_A_SECOND);
      await expect(phone.getByTestId('plate-title')).toBeHidden();
    }
    await expect(tv.locator('[data-id="door"]')).toHaveAttribute('data-open', 'true');
  });

  await test.step('they leave, and the second room has its own plates', async () => {
    await walk(ola, 'ne', 'ne', 'se', 'se');
    await ola.getByTestId('action-button').tap();
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('next-room-button').tap();
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', { timeout: 10_000 });
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'test-together');
    await expectStates(tv, ['shining', 'shining', 'dark', 'dark', 'dark', 'dark']);
  });

  await test.step('who is too early has to step off', async () => {
    // Kuba waits one step from the second plate.
    await walk(kuba, 'ne', 'nw', 'nw');
    await walk(ola, 'se', 'se', 'se', 'se', 'se', 'ne', 'ne', 'ne');
    await expectLines(tv, ['Płyty 1 / 2', 'Wejdźcie razem']);
    await expectStates(tv, ['out', 'shining', 'dark', 'dark', 'dark', 'dark']);
    await expectLines(tv, ['Płyty 0 / 2', 'Wejdźcie razem']);
    await expectPlateCard(ola, 'Za wcześnie!', 0, 2);
    await walk(ola, 'sw');
    await expectStates(tv, ['shining', 'shining', 'dark', 'dark', 'dark', 'dark']);
    await expect(ola.getByTestId('plate-title')).toBeHidden();
  });

  await test.step('both step on together, and the adventure ends', async () => {
    await Promise.all([walk(ola, 'ne'), walk(kuba, 'nw')]);
    await expectStates(tv, Array<string>(6).fill('done'), WITHIN_A_SECOND);
    await expect(kuba.getByTestId('toast')).toHaveText('Ding-dong! Drzwi są otwarte.');
    await walk(ola, 'ne', 'ne', 'ne', 'nw', 'nw', 'nw');
    await ola.getByTestId('action-button').tap();
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody', NO_HURRY);
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

/** How far right the floor of a 16×12 room goes at this height, see the plan 018. */
const floorEndsAt = (y: number): number => 712 + 2 * (614 - y);

/** Two groups with the widest texts, in a room as big as the rooms with 72 px tiles can be. */
const inProgress: TvPlateGroup[] = [false, true].map((sameTime, i) => ({
  plates: Array.from({ length: 6 }, (_, x) => ({ tile: { x, y: 2 + 2 * i }, state: 'occupied' as const })),
  progress: { occupied: 6, needed: 6, sameTime, secondsLeft: sameTime ? null : 10 },
}));
const players: TvPlayer[] = ELF_IDS.map((elf, x) => ({
  ...{ id: elf, name: 'WWWWWWWWWWWW', elf, connected: true, looking: false },
  tile: { x, y: 2 },
}));
const bigRoom = (plates: TvPlateGroup[]): TvView => ({
  scene: 'room',
  room: { id: 'big', cols: 16, rows: 12, tileWidth: 72 },
  ...{ players, objects: [], plates, items: [] },
});

for (const language of ['pl', 'en'] as const) {
  test(`the lines cover neither a big floor nor the strip: ${language}`, async ({ browser }) => {
    let socket: WebSocketRoute | undefined;
    const show = (view: TvView): void => {
      const msg: ServerToTvMessage = { v: PROTOCOL_VERSION, t: 'tvView', ...view };
      socket?.send(JSON.stringify(msg));
    };
    const tv = await openTvPage(browser, {}, async (page) => {
      await page.routeWebSocket(/\/ws/, (route) => {
        socket = route;
        show(bigRoom(inProgress.map((group) => ({ ...group, progress: null }))));
      });
    });
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'big');
    if (language === 'en') await tv.keyboard.press('l');
    await expect(tv.locator('html')).toHaveAttribute('lang', language);
    await expectLines(tv, []);
    await drawn(tv);
    const beside: Part = { x: 0, y: 0, width: floorEndsAt(464), height: STRIP.y };
    const [strip, floor] = [await picture(tv, STRIP), await picture(tv, beside)];

    show(bigRoom(inProgress));
    const lines = plateLines(inProgress, language);
    await expectLines(
      tv,
      lines.map(({ label, value }) => `${label} ${value}`.trim()),
    );
    await drawn(tv);
    expect(await changedPixels(tv, strip, STRIP)).toBe(0);
    expect(await changedPixels(tv, floor, beside)).toBe(0);

    // Where the layout puts them with the real font of this browser, and where they are drawn.
    const widths = await tv.evaluate(
      ({ texts, size }) => {
        const context = document.createElement('canvas').getContext('2d');
        if (!context) throw new Error('no 2d context');
        return texts.map(({ text, bold }) => {
          context.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
          return [text, context.measureText(text).width] as const;
        });
      },
      {
        size: PLATE_LINE.textSize,
        texts: lines.flatMap(({ label, value }) => [
          { text: label, bold: false },
          { text: value, bold: true },
        ]),
      },
    );
    const boxes = plateLineBoxes(lines, (text) => new Map(widths).get(text) ?? NaN);
    expect(boxes).toHaveLength(4);
    for (const { x, top, width } of boxes) {
      expect(x).toBeGreaterThan(floorEndsAt(top) + 20);
      const around: Part = { x: x - 20, y: top - 1, width: width + 40, height: PLATE_LINE.height + 2 };
      const edges = await edgesOf(tv, around, palette.tile.css);
      expect(Math.abs(edges.left - x)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.right - (x + width))).toBeLessThanOrEqual(1);
    }
    expectNoProblems(tv);
  });
}
