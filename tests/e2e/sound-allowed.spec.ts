import { expect, test, type Page } from '@playwright/test';
import { familyRooms } from '../../src/server/testServer';
import { lobbyWith } from './fakeTv';
import { FilmTv } from './filmTv';
import { playOnOwnServer } from './ownServer';
import {
  CODE,
  SEAT_ENDS,
  expectNoProblems,
  openKeypad,
  openTvPage,
  pressAction,
  startedPlayers,
  takesTaps,
  tapKeys,
  walkOlaToTheSafe,
} from './pages';

// A browser that allows sound at once. A launch option of the whole file: Playwright refuses it inside a describe.
test.use({ launchOptions: { args: ['--enable-gpu', '--autoplay-policy=no-user-gesture-required'] } });

// The Packing Room of the first version, where `walkOlaToTheSafe` and `CODE` work.
playOnOwnServer(3115, familyRooms('packing-room-v1', 'parcel-warehouse'));

// A page left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Counts the audio contexts the page makes. */
async function countContexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    const counted = window as unknown as { audioContexts: number };
    counted.audioContexts = 0;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        counted.audioContexts++;
      }
    };
  });
}

/** Counts the brass notes the page starts: in the ending film only the fanfare has them. */
async function countBrass(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const counted = window as unknown as { brassNotes: number };
    counted.brassNotes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      if (this.type === 'sawtooth') counted.brassNotes++;
      start.call(this, when);
    };
  });
}

const brassNotes = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { brassNotes: number }).brassNotes);

test('the tv never asks for a click when sound is allowed', async ({ browser }) => {
  const tv = await openTvPage(browser);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  for (let waited = 0; waited < 3000; waited += 100) {
    await expect(tv.getByTestId('tv-sound-line')).toBeEmpty({ timeout: 0 });
    await tv.waitForTimeout(100);
  }
  expectNoProblems(tv);
});

test('a short game with sound makes one audio context and no errors', async ({ browser }) => {
  const tv = await openTvPage(browser, {}, countContexts);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  const [ola, kuba] = await startedPlayers(browser, tv, [
    { name: 'Ola', elf: 'keenEar' },
    { name: 'Kuba', elf: 'handyman' },
  ]);
  if (!ola || !kuba) throw new Error('a phone is missing');
  // Steps, a wrong code, the safe and the end of the room.
  await walkOlaToTheSafe(ola);
  await openKeypad(ola);
  await tapKeys(ola, '0', '0', '0', '0', 'ok');
  await tapKeys(ola, ...CODE, 'ok');
  await takesTaps(ola, 'pad');
  await pressAction(ola);
  await expect(ola.getByTestId('done')).toBeVisible();
  await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
  expect(await tv.evaluate(() => (window as unknown as { audioContexts: number }).audioContexts)).toBe(1);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('the ending film plays its fanfare once, with no errors and no second audio context', async ({
  browser,
}) => {
  const film = await FilmTv.start(browser, {}, async (page) => {
    await countContexts(page);
    await countBrass(page);
  });
  const { tv } = film;
  // The carol, then bells and a tune from the take-off on, then the fanfare with the wishes.
  await film.jumpTo(10_000);
  await tv.waitForTimeout(1500);
  expect(await brassNotes(tv)).toBe(0);
  await film.jumpTo(21_500);
  await tv.waitForTimeout(1500);
  expect(await brassNotes(tv)).toBe(6);
  await expect(tv.getByTestId('tv-film-wishes')).toBeAttached();
  await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
  // The lobby stops what is still to come.
  film.send(lobbyWith(['Ola', 'Kuba']));
  await expect(tv.getByTestId('tv-film')).toHaveCount(0);
  await tv.waitForTimeout(500);
  expect(await tv.evaluate(() => (window as unknown as { audioContexts: number }).audioContexts)).toBe(1);
  expectNoProblems(tv);
});
