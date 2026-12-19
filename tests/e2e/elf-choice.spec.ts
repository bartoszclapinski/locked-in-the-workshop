import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { elfColors, palette } from '../../src/client/common/palette';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import {
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  roomCode,
  socketActivity,
  takeElf,
  tapReady,
} from './pages';

// The server is shared: a phone left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const WITHIN_A_SECOND = { timeout: 1000 };
const SMALL_PHONE = { width: 360, height: 640 };
const MIN_TAP_HEIGHT = 56;

async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('the element is not visible');
  return box;
}

async function expectInsideScreen(phone: Page, testId: string): Promise<void> {
  const box = await boxOf(phone.getByTestId(testId));
  expect(box.height).toBeGreaterThanOrEqual(MIN_TAP_HEIGHT);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(SMALL_PHONE.height);
}

async function expectNoSidewaysScroll(phone: Page): Promise<void> {
  const width = await phone.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(SMALL_PHONE.width);
}

test('on a small phone everything is big enough to tap and "Gotowe" is always visible', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const phone = await openPhone(browser, await joinPath(tv), SMALL_PHONE);
  await joinAs(phone, 'Maksymiliana');
  await expect(phone.getByTestId('choose')).toBeVisible();

  for (const language of ['pl', 'en']) {
    await expect(phone.locator('html')).toHaveAttribute('lang', language);
    for (const elf of ELF_IDS) {
      const { height } = await boxOf(phone.getByTestId(`elf-${elf}`));
      expect(height).toBeGreaterThanOrEqual(MIN_TAP_HEIGHT);
    }
    await expectInsideScreen(phone, 'ready-button');
    await expectNoSidewaysScroll(phone);

    // The last row can be reached and is not covered by the button.
    await phone.getByTestId('elf-keenEar').scrollIntoViewIfNeeded();
    const last = await boxOf(phone.getByTestId('elf-keenEar'));
    const button = await boxOf(phone.getByTestId('ready-button'));
    expect(last.y + last.height).toBeLessThanOrEqual(button.y);

    await takeElf(phone, 'keenEar');
    await tapReady(phone);
    await expectInsideScreen(phone, 'start-button');
    await expectInsideScreen(phone, 'change-button');
    await expectNoSidewaysScroll(phone);
    await phone.getByTestId('change-button').tap();
    await expect(phone.getByTestId('choose')).toBeVisible();
    await phone.getByTestId('language-button').tap();
  }
  expectNoProblems(phone);
});

test('a double tap on "Gotowe" does not start the game', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  const kuba = await openPhone(browser, path);
  await joinAs(kuba, 'Kuba');
  await takeElf(kuba, 'tiny');
  await tapReady(kuba);

  const ready = await boxOf(ola.getByTestId('ready-button'));
  const place = { x: ready.x + ready.width / 2, y: ready.y + ready.height / 2 };
  await ola.touchscreen.tap(place.x, place.y);
  await ola.waitForSelector('[data-testid="start-button"]:enabled');
  await ola.touchscreen.tap(place.x, place.y);

  // Start really is in this place, so the second tap would have pressed it.
  const start = await boxOf(ola.getByTestId('start-button'));
  expect(place.y).toBeGreaterThan(start.y);
  expect(place.y).toBeLessThan(start.y + start.height);
  // After the pause the button works; a game started by the double tap would have no button to tap.
  await ola.waitForTimeout(600);
  await expect(ola.getByTestId('waiting')).toBeVisible();
  await expect(kuba.getByTestId('waiting')).toBeVisible();
  await ola.touchscreen.tap(place.x, place.y);
  await expect(ola.getByTestId('started')).toBeVisible();
  for (const phone of [ola, kuba]) expectNoProblems(phone);
});

/** How many pixels of the part of the 1280×720 canvas have (almost) this color. */
async function countPixels(
  tv: Page,
  part: { x: number; y: number; width: number; height: number },
  color: string,
): Promise<number> {
  const png = (await tv.locator('canvas').screenshot()).toString('base64');
  return tv.evaluate(
    async ({ png, part, color }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(part.x, part.y, part.width, part.height);
      const wanted = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (wanted.every((value, channel) => Math.abs((data[i + channel] ?? 0) - value) <= 3)) count++;
      }
      return count;
    },
    { png, part, color },
  );
}

/** The first place in the lobby, as drawn by `LobbyScene`. */
const FIRST_TILE = { x: 696, y: 130, width: 249, height: 132 };

test('the tv draws the elf in its color and a gold ready mark', async ({ browser }) => {
  const tv = await openTv(browser);
  const ola = await openPhone(browser, await joinPath(tv));
  await joinAs(ola, 'Ola');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola']);
  const red = (): Promise<number> => countPixels(tv, FIRST_TILE, elfColors.strongman.css);
  const gold = (): Promise<number> => countPixels(tv, FIRST_TILE, palette.gold.css);
  expect(await red()).toBe(0);

  await takeElf(ola, 'strongman');
  // The body and the hat of the 60×78 elf.
  await expect.poll(red).toBeGreaterThan(700);
  expect(await gold()).toBe(0);

  await tapReady(ola);
  await expect.poll(gold).toBeGreaterThan(100);
  expectNoProblems(tv);
});

/** Ola (host, Strongman) and Kuba (Tiny), both ready. */
async function readyPair(browser: Browser, tv: Page): Promise<{ ola: Page; kuba: Page }> {
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  const kuba = await openPhone(browser, path);
  await joinAs(kuba, 'Kuba');
  await takeElf(kuba, 'tiny');
  await tapReady(kuba);
  return { ola, kuba };
}

test('start opens the game on the tv, and the lobby comes back when everybody has left', async ({
  browser,
}) => {
  // Many screenshots, and each one is slow without a graphics card.
  test.setTimeout(60_000);
  const tv = await openTv(browser);
  const code = await roomCode(tv);
  const picture = async (): Promise<string> => (await tv.locator('canvas').screenshot()).toString('base64');
  const emptyLobby = await picture();

  // Twice, because the scenes of the TV are created again.
  for (let round = 0; round < 2; round++) {
    const { ola, kuba } = await readyPair(browser, tv);
    await expect(tv.getByTestId('tv-hint')).toHaveText('Wszyscy gotowi! Ola naciska Start');
    const lobby = await picture();
    await ola.getByTestId('start-button').tap();
    await expect(tv.getByTestId('tv-started')).toHaveText('Zaczynamy!', WITHIN_A_SECOND);
    await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
    await expect(tv.getByTestId('tv-skill')).toHaveText(['Siłacz', 'Mały']);
    await expect(tv.getByTestId('tv-room-code')).toHaveCount(0);
    await expect.poll(picture).not.toBe(lobby);
    // The elf is twice as big as in the lobby, so this is really the start screen.
    const middle = { x: 340, y: 130, width: 600, height: 500 };
    await expect.poll(() => countPixels(tv, middle, elfColors.strongman.css)).toBeGreaterThan(1500);

    for (const phone of [ola, kuba]) {
      expectNoProblems(phone);
      await phone.context().close();
    }
    await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6');
    expect(await roomCode(tv)).toBe(code);
    await expect.poll(picture).toBe(emptyLobby);
  }
  expectNoProblems(tv);
});

const row = (phone: Page, elf: ElfId): Locator => phone.getByTestId(`elf-${elf}`);
const owner = (phone: Page, elf: ElfId): Locator => row(phone, elf).getByTestId('elf-owner');

test('the choice shows six elves with their skills', async ({ browser }) => {
  const tv = await openTv(browser);
  const phone = await openPhone(browser, await joinPath(tv));
  await joinAs(phone, 'Ola');
  const choose = phone.getByTestId('choose');
  await expect(choose.getByRole('heading')).toHaveText('Wybierz elfa');
  await expect(choose).toContainText('Każdy elf umie coś, czego nie umieją inni.');
  await expect(choose.locator('.elf-name')).toHaveText([
    'Siłacz',
    'Złota rączka',
    'Mały',
    'Latarka UV',
    'Tłumacz run',
    'Słuch',
  ]);
  await expect(choose.locator('.elf-skill')).toHaveText([
    'Przesuwa ciężkie skrzynie',
    'Naprawia zepsute mechanizmy',
    'Wchodzi do szybów',
    'Widzi ukryte znaki',
    'Czyta stare runy elfów',
    'Słyszy, co tyka w środku',
  ]);
  await expect(choose.getByTestId('elf-owner')).toHaveText(Array<string>(6).fill('wolny'));
  await expect(choose.getByTestId('ready-button')).toHaveText('Gotowe');
  await expect(choose.getByTestId('ready-button')).toBeDisabled();
  expectNoProblems(phone);
});

test('an elf taken by one player is seen by everybody, and "Gotowe" can be taken back', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  const kuba = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await expect(ola.getByTestId('choose')).toBeVisible();
  await joinAs(kuba, 'Kuba');
  await expect(kuba.getByTestId('choose')).toBeVisible();

  await row(ola, 'strongman').tap();
  await Promise.all([
    expect(owner(ola, 'strongman')).toHaveText('ty', WITHIN_A_SECOND),
    expect(owner(kuba, 'strongman')).toHaveText('Ola', WITHIN_A_SECOND),
    expect(tv.getByTestId('tv-skill')).toHaveText(['Siłacz'], WITHIN_A_SECOND),
  ]);
  await expect(row(kuba, 'strongman')).toBeDisabled();
  const olaOnTv = tv.getByTestId('tv-player').first();
  await expect(olaOnTv).toHaveText('Ola');
  await expect(olaOnTv).toHaveAttribute('data-elf', 'strongman');
  await expect(olaOnTv).toHaveAttribute('data-ready', 'false');

  await tapReady(ola);
  await expect(ola.getByTestId('waiting-elf')).toHaveText('Czerwony · Siłacz');
  await expect(ola.getByTestId('waiting')).toContainText('Przesuwa ciężkie skrzynie');
  await expect(olaOnTv).toHaveAttribute('data-ready', 'true');

  await ola.getByTestId('change-button').tap();
  await expect(ola.getByTestId('choose')).toBeVisible();
  await expect(owner(ola, 'strongman')).toHaveText('ty');
  await expect(olaOnTv).toHaveAttribute('data-ready', 'false');
  await expect(olaOnTv).toHaveAttribute('data-elf', 'strongman');

  // Another free elf: the old one is free again for Kuba.
  await takeElf(ola, 'keenEar');
  await expect(owner(kuba, 'strongman')).toHaveText('wolny');
  await expect(row(kuba, 'strongman')).toBeEnabled();
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('only the host starts, and only when everybody is ready', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  const blocker = ola.getByTestId('start-blocker');
  const startButton = ola.getByTestId('start-button');
  await expect(blocker).toHaveText('Potrzebne są co najmniej 2 elfy');
  await expect(startButton).toHaveText('Start');
  await expect(startButton).toBeDisabled();

  const kuba = await openPhone(browser, path);
  await joinAs(kuba, 'Kuba');
  await expect(blocker).toHaveText('Czekamy na: Kuba');
  await expect(startButton).toBeDisabled();

  await takeElf(kuba, 'tiny');
  await tapReady(kuba);
  await expect(kuba.getByTestId('start-button')).toBeHidden();
  await expect(kuba.getByTestId('host-hint')).toHaveText('Gdy wszyscy będą gotowi, Ola naciśnie Start.');
  await expect(ola.getByTestId('host-hint')).toBeHidden();
  await expect(blocker).toBeHidden();

  await startButton.tap();
  await Promise.all([
    expect(tv.getByTestId('tv-started')).toBeAttached(WITHIN_A_SECOND),
    expect(ola.getByTestId('started-elf')).toHaveText('Czerwony · Siłacz', WITHIN_A_SECOND),
    expect(kuba.getByTestId('started-elf')).toHaveText('Żółty · Mały', WITHIN_A_SECOND),
  ]);
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
  await expect(tv.getByTestId('tv-skill')).toHaveText(['Siłacz', 'Mały']);
  await expect(ola.getByTestId('started')).toContainText('Zaczynamy! Patrz na telewizor.');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

test('every new screen switches its language and nothing else', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await readyPair(browser, tv);
  const framesBefore = socketActivity(ola).sent.length;
  const language = ola.getByTestId('language-button');

  const waiting = ola.getByTestId('waiting');
  await language.tap();
  for (const text of ['Hi, Ola!', 'Red · Strongman', 'Moves heavy crates', 'Change elf', 'Start']) {
    await expect(waiting).toContainText(text);
  }
  await kuba.getByTestId('language-button').tap();
  await expect(kuba.getByTestId('host-hint')).toHaveText('When everyone is ready, Ola will press Start.');
  await expect(tv.getByTestId('tv-hint')).toHaveText('Wszyscy gotowi! Ola naciska Start');
  await tv.keyboard.press('l');
  await expect(tv.getByTestId('tv-hint')).toHaveText('Everyone is ready! Ola presses Start');
  await expect(tv.getByTestId('tv-skill')).toHaveText(['Strongman', 'Tiny']);

  await ola.getByTestId('change-button').tap();
  const choose = ola.getByTestId('choose');
  for (const text of ['Choose your elf', 'Every elf can do something the others cannot.', 'Ready']) {
    await expect(choose).toContainText(text);
  }
  await expect(row(ola, 'tiny')).toHaveText(/Tiny\s*Crawls into ventilation shafts\s*Kuba/);
  await expect(owner(ola, 'strongman')).toHaveText('you');
  await expect(owner(ola, 'keenEar')).toHaveText('free');
  await language.tap();
  await expect(choose).toContainText('Wybierz elfa');
  await expect(owner(ola, 'strongman')).toHaveText('ty');
  await expect(owner(ola, 'keenEar')).toHaveText('wolny');
  await tapReady(ola);

  await ola.getByTestId('start-button').tap();
  const started = ola.getByTestId('started');
  await expect(started).toContainText('Zaczynamy! Patrz na telewizor.');
  await language.tap();
  await expect(started).toContainText('Here we go! Look at the TV.');
  await expect(started).toContainText('Red · Strongman');
  await expect(tv.getByTestId('tv-started')).toHaveText('Here we go!');
  await tv.keyboard.press('l');
  await expect(tv.getByTestId('tv-started')).toHaveText('Zaczynamy!');
  await expect(tv.getByTestId('tv-skill')).toHaveText(['Siłacz', 'Mały']);
  await expect(tv.getByTestId('tv-language')).toHaveText('English · L');

  // "Change elf", "Ready" and Start, but nothing for the language; one connection all the time.
  const { opened, sent } = socketActivity(ola);
  expect(opened).toBe(1);
  const types = sent.slice(framesBefore).map((frame) => (JSON.parse(frame) as { t: string }).t);
  expect(types).toEqual(['ready', 'ready', 'start']);
  expect(socketActivity(tv).opened).toBe(1);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
