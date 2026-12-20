import { expect, test, type Page } from '@playwright/test';
import { FLIGHT_MS } from '../../src/client/tv/endingFlight';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv } from '../../src/shared/game/tvView';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import { CANVAS, changedPixels, drawn, expectNoProblems, openTvPage, picture, type Part } from './pages';

// The end of the story on the real TV page, with a fake server behind it.

/** The sky with the sleigh, without the texts and the corners of the screen. */
const SKY: Part = { x: 200, y: 0, width: 880, height: 325 };

/** As after the last Action in Santa's Bedroom: 5 minutes there, 40 before. */
async function openEnding(browser: Parameters<typeof openTvPage>[0]): Promise<Page> {
  const room = loadRoom('santas-bedroom', ROOMS_DIR);
  const play = new Play(room, 4);
  play.now = 320_000;
  play.game = {
    ...play.game,
    ...{ flags: ['awake'], earlierSeconds: [1200, 1190] },
    tiles: { ...play.game.tiles, strongman: { x: 5, y: 5 } },
  };
  play.act('strongman', { t: 'action' });
  const view = viewForTv(play.game, play.lobby, room, TEST_ROOM_INFO);
  const tv = await openTvPage(browser, {}, async (page) => {
    await page.routeWebSocket(/\/ws/, (route) => {
      const msg: ServerToTvMessage = { v: PROTOCOL_VERSION, t: 'tvView', ...view };
      route.send(JSON.stringify(msg));
    });
  });
  await expect(tv.getByTestId('tv-done-heading')).toBeAttached();
  return tv;
}

const POLISH = [
  'Sanie już lecą, a worek jest pełen prezentów.',
  '„Dziękuję, elfy! Bez was przespałbym święta!”',
  'Wesołych Świąt!',
];

test('the sleigh flies once and then stands still, whatever the language is', async ({ browser }) => {
  test.setTimeout(60_000);
  const tv = await openEnding(browser);
  // All texts are there from the first moment.
  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
  await expect(tv.getByTestId('tv-done-title')).toHaveText('Mikołaj wstał!');
  await expect(tv.getByTestId('tv-ending-line')).toHaveText(POLISH);
  await expect(tv.getByTestId('tv-done-total')).toHaveText(/45:10$/);
  await drawn(tv);
  const start = performance.now();
  const until = (ms: number): Promise<void> => tv.waitForTimeout(Math.max(0, start + ms - performance.now()));

  const first = await picture(tv, SKY);
  await until(2000);
  expect(await changedPixels(tv, first, SKY)).toBeGreaterThan(100);

  await test.step('another language in the middle changes the texts, and the flight goes on', async () => {
    await until(FLIGHT_MS / 2);
    await tv.keyboard.press('l');
    await expect(tv.getByTestId('tv-done-heading')).toHaveText('The end of the adventure');
    await expect(tv.getByTestId('tv-done-title')).toHaveText('Santa is up!');
    await expect(tv.getByTestId('tv-ending-line')).toHaveText([
      'The sleigh is on its way with a sack full of presents.',
      '“Thank you, elves! I would have slept through it all!”',
      'Merry Christmas!',
    ]);
  });

  await test.step('after the flight nothing moves', async () => {
    await until(FLIGHT_MS + 300);
    const landed = await picture(tv, CANVAS);
    const landedSky = await picture(tv, SKY);
    await tv.waitForTimeout(1500);
    expect(await changedPixels(tv, landed, CANVAS)).toBe(0);

    await tv.keyboard.press('l');
    await expect(tv.getByTestId('tv-ending-line')).toHaveText(POLISH);
    await drawn(tv);
    expect(await changedPixels(tv, landedSky, SKY)).toBe(0);
    await tv.waitForTimeout(1000);
    expect(await changedPixels(tv, landedSky, SKY)).toBe(0);
  });
  expectNoProblems(tv);
});

test('a reloaded TV shows the end of the story again', async ({ browser }) => {
  const tv = await openEnding(browser);
  await tv.reload();
  await expect(tv.getByTestId('tv-done-heading')).toHaveText('Koniec przygody');
  await expect(tv.getByTestId('tv-ending-line')).toHaveText(POLISH);
  await drawn(tv);
  expectNoProblems(tv);
});
