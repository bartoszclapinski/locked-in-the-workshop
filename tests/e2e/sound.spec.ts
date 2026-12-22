import { expect, test, type Page } from '@playwright/test';
import { SEAT_ENDS, expectNoProblems, openTv, openTvPage } from './pages';

// The sound of the TV with the autoplay policy of the config: the browser waits for a click or a key.

// The server is shared: a page left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const LOCKED_PL = 'Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.';
const LOCKED_EN = 'Click or press a key to turn on the sound.';
const line = (tv: Page) => tv.getByTestId('tv-sound-line');
const musicKey = (tv: Page) => tv.getByTestId('tv-music-key');

/** Somewhere on the picture where nothing can be clicked. */
const clickThePicture = (tv: Page): Promise<void> => tv.mouse.click(640, 400);

/** The page keeps its audio context where the test can see it. */
async function keepContext(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        (window as unknown as { audio: AudioContext }).audio = this;
      }
    };
  });
}

/** A click or a key starts the context a moment later; M works only then, as for a player, who is never that quick. */
async function soundIsOn(tv: Page): Promise<void> {
  await expect
    .poll(() => tv.evaluate(() => (window as unknown as { audio: AudioContext }).audio.state))
    .toBe('running');
}

/** The line stays empty for this long. */
async function staysEmpty(tv: Page, ms: number): Promise<void> {
  for (let waited = 0; waited < ms; waited += 100) {
    await expect(line(tv)).toBeEmpty({ timeout: 0 });
    await tv.waitForTimeout(100);
  }
}

test('the tv asks for a click to turn on the sound, and the click turns it on for good', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  await expect(line(tv)).toHaveText(LOCKED_PL);
  await expect(musicKey(tv)).toHaveText('M: muzyka');
  await clickThePicture(tv);
  await expect(line(tv)).toBeEmpty();
  await staysEmpty(tv, 2000);
  await expect(musicKey(tv)).toHaveText('M: muzyka');
  expectNoProblems(tv);
});

test('the line is in English too, and the key L also turns the sound on', async ({ browser }) => {
  const tv = await openTv(browser);
  await expect(line(tv)).toHaveText(LOCKED_PL);
  await tv.keyboard.press('l');
  await expect(tv.getByTestId('tv-music-key')).toHaveText('M: music');
  await expect(line(tv)).toBeEmpty();

  const english = await openTvPage(browser, {}, async (page) => {
    await page.addInitScript(() => localStorage.setItem('language-tv', 'en'));
  });
  await expect(english.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  await expect(line(english)).toHaveText(LOCKED_EN);
  for (const page of [tv, english]) expectNoProblems(page);
});

test('M mutes and unmutes the music with a note, and the choice stays after a reload', async ({
  browser,
}) => {
  const tv = await openTvPage(browser, {}, keepContext);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  await clickThePicture(tv);
  await soundIsOn(tv);
  await expect(line(tv)).toBeEmpty();
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'on');

  await tv.keyboard.press('m');
  await expect(line(tv)).toHaveText('Muzyka wyłączona', { timeout: 500 });
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'off');
  await expect(line(tv)).toBeEmpty({ timeout: 2500 });
  await tv.keyboard.press('m');
  await expect(line(tv)).toHaveText('Muzyka włączona', { timeout: 500 });
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'on');

  // Ctrl+M changes nothing; a held M counts once.
  await tv.keyboard.press('Control+m');
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'on');
  await tv.keyboard.down('m');
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'off');
  await tv.keyboard.down('m');
  await tv.keyboard.up('m');
  await tv.waitForTimeout(300);
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'off');

  await tv.reload();
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'off');
  await expect(line(tv)).toHaveText(LOCKED_PL);
  // The key that turns the sound on does nothing else.
  await tv.keyboard.press('m');
  await expect(line(tv)).toBeEmpty();
  await staysEmpty(tv, 500);
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'off');
  await soundIsOn(tv);
  await tv.keyboard.press('m');
  await expect(line(tv)).toHaveText('Muzyka włączona', { timeout: 500 });
  await expect(musicKey(tv)).toHaveAttribute('data-music', 'on');
  expectNoProblems(tv);
});

test('a tv without Web Audio shows no line and no key, and simply stays silent', async ({ browser }) => {
  const tv = await openTvPage(browser, {}, async (page) => {
    await page.addInitScript(() => {
      delete (window as { AudioContext?: unknown }).AudioContext;
    });
  });
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  await staysEmpty(tv, 1000);
  await expect(musicKey(tv)).toBeEmpty();
  await tv.keyboard.press('m');
  await clickThePicture(tv);
  await staysEmpty(tv, 500);
  expectNoProblems(tv);
});
