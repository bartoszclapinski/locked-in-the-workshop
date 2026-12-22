import { chromium, expect, test, type Browser, type Page } from '@playwright/test';
import { palette } from '../../src/client/common/palette';
import { loadAdventure } from '../../src/server/adventureFile';
import { lobbyWith } from './fakeTv';
import {
  CANVAS,
  changedOutside,
  drawn,
  edgesOf,
  expectNoProblems,
  openTvPage,
  picture,
  SEAT_ENDS,
  WITHIN_A_SECOND,
  type Part,
} from './pages';

// The reminder of F11 in the lobby, and the request to keep the screen on.

const REMINDER = 'Pełny ekran: klawisz F11';

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test.describe('in a real window', () => {
  /** The browser of the other tests has no window that could be in full screen; the new headless mode has one. */
  let own: Browser;
  test.beforeAll(async () => {
    own = await chromium.launch({ channel: 'chromium' });
  });
  test.afterAll(() => own.close());

  /** Its viewport is the window itself, so the options of the other tests about its size do not fit. */
  async function openOwnTv(baseURL: string | undefined, init?: () => void): Promise<[Page, string[]]> {
    const options: object = { baseURL, viewport: null, deviceScaleFactor: undefined };
    const context = await own.newContext(options);
    const tv = await context.newPage();
    const problems: string[] = [];
    tv.on('pageerror', ({ message }) => problems.push(message));
    if (init) await tv.addInitScript(init);
    await tv.goto('/tv/');
    return [tv, problems];
  }

  type WindowState = 'normal' | 'maximized' | 'fullscreen';

  /** The browser itself changes its window, as with the F11 key. */
  async function windowOf(tv: Page): Promise<(windowState: WindowState) => Promise<void>> {
    const session = await tv.context().newCDPSession(tv);
    const { windowId } = await session.send('Browser.getWindowForTarget');
    return async (windowState) => {
      await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState } });
    };
  }

  test('the lobby reminds of F11 until the browser is in full screen', async ({ baseURL }) => {
    const [tv, problems] = await openOwnTv(baseURL);
    const reminder = tv.getByTestId('tv-full-screen');
    const change = await windowOf(tv);
    // The test before this one may have left a game behind.
    await expect(reminder).toHaveText(REMINDER, SEAT_ENDS);
    await change('maximized');
    await expect.poll(() => tv.evaluate(() => outerWidth >= screen.availWidth)).toBe(true);
    await expect(reminder).toHaveText(REMINDER);
    await change('normal');
    await change('fullscreen');
    await expect(reminder).toHaveText('', WITHIN_A_SECOND);
    await change('normal');
    await expect(reminder).toHaveText(REMINDER, WITHIN_A_SECOND);
    expect(problems).toEqual([]);
    await tv.context().close();
  });

  test('the page keeps the screen on, and asks again when it is seen again', async ({ baseURL }) => {
    const [tv, problems] = await openOwnTv(baseURL, () => {
      const answers: string[] = [];
      Object.assign(window, { answers });
      const request = navigator.wakeLock.request.bind(navigator.wakeLock);
      navigator.wakeLock.request = async (type) => {
        try {
          const lock = await request(type);
          answers.push('granted');
          return lock;
        } catch (err) {
          answers.push('refused');
          throw err;
        }
      };
    });
    const answers = (): Promise<string[]> =>
      tv.evaluate(() => (window as unknown as { answers: string[] }).answers);
    await expect.poll(answers).toEqual(['granted']);
    await tv.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(answers).toEqual(['granted', 'granted']);
    expect(problems).toEqual([]);
    await tv.context().close();
  });
});

/** The lower margin under the left column, where only the reminder may be. */
const PLACE: Part = { x: 40, y: 649, width: 600, height: 71 };

const EMPTY = { ...lobbyWith([]), hostId: null, canStart: false };
const FULL = lobbyWith(['WAWAWAWAWAWA', 'Kuba', 'Zosia', 'Staś', 'Babcia', 'Dziadek']);

const ROOM_NAMES = loadAdventure().floors.flatMap(({ rooms }) => rooms.map(({ name }) => name));
const longest = (names: string[]): string => names.reduce((a, b) => (b.length > a.length ? b : a));
const nextRoom = {
  pl: longest(ROOM_NAMES.map(({ pl }) => pl)),
  en: longest(ROOM_NAMES.map(({ en }) => en)),
};

const LOBBIES: [name: string, lobby: object][] = [
  ['0 players', EMPTY],
  ['6 players and a saved game', { ...FULL, savedGame: { nextRoom, playOn: true } }],
  ['no network', { ...EMPTY, joinUrl: null }],
];

/** The page with this lobby, whose browser says what `setFullScreen` told it; at first not in full screen. */
function openLobby(browser: Browser, lobby: object): Promise<Page> {
  return openTvPage(browser, {}, async (page) => {
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      const fake = Object.assign(new EventTarget(), { matches: false });
      Object.assign(window, {
        matchMedia: (query: string) => (query === '(display-mode: fullscreen)' ? fake : real(query)),
        setFullScreen: (matches: boolean) => {
          fake.matches = matches;
          fake.dispatchEvent(new Event('change'));
        },
      });
    });
    await page.routeWebSocket(/\/ws/, (route) => route.send(JSON.stringify(lobby)));
  });
}

async function setFullScreen(tv: Page, isFullScreen: boolean): Promise<void> {
  await tv.evaluate((value) => {
    (window as unknown as { setFullScreen: (value: boolean) => void }).setFullScreen(value);
  }, isFullScreen);
  await expect(tv.getByTestId('tv-full-screen')).toHaveText(isFullScreen ? '' : /F11/);
  await drawn(tv);
}

for (const [name, lobby] of LOBBIES) {
  test(`the reminder has its own place in the lobby: ${name}`, async ({ browser }, testInfo) => {
    const tv = await openLobby(browser, lobby);
    // The request to turn on the sound comes a moment after the page, and the first key takes it away: both before the
    // pictures, which must not see the line about the sound change.
    const soundLine = tv.getByTestId('tv-sound-line');
    await expect(soundLine).not.toBeEmpty();
    await tv.keyboard.press('Shift');
    await expect(soundLine).toBeEmpty();
    for (const language of ['pl', 'en']) {
      await expect(tv.locator('html')).toHaveAttribute('lang', language);
      await expect(tv.getByTestId('tv-counter')).toHaveText(/ \/ 6/);
      await setFullScreen(tv, false);
      const { left, top, right, bottom } = await edgesOf(tv, PLACE, palette.soft.css);
      expect(left).toBeGreaterThanOrEqual(72);
      expect(right).toBeLessThanOrEqual(632);
      expect(top).toBeGreaterThanOrEqual(652);
      expect(bottom).toBeLessThanOrEqual(690);
      await testInfo.attach(`${name}, ${language}`, {
        body: await tv.screenshot(),
        contentType: 'image/png',
      });

      const reminding = await picture(tv, CANVAS);
      await setFullScreen(tv, true);
      expect(await changedOutside(tv, reminding, PLACE)).toBe(0);
      await expect(edgesOf(tv, PLACE, palette.soft.css)).rejects.toThrow('in this part');
      await tv.keyboard.press('l');
    }
    expectNoProblems(tv);
  });
}
