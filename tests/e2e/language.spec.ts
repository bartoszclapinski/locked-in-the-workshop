import { expect, test, type Page } from '@playwright/test';
import {
  CANVAS,
  changedPixels,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  picture,
  socketActivity,
  takeElf,
  tapReady,
} from './pages';

// The server is shared: a phone left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

async function expectPageLanguage(page: Page, language: 'pl' | 'en'): Promise<void> {
  await expect(page).toHaveTitle(language === 'pl' ? 'Zamknięci w Warsztacie' : 'Locked in the Workshop');
  await expect(page.locator('html')).toHaveAttribute('lang', language);
}

async function expectJoinForm(phone: Page, language: 'pl' | 'en'): Promise<void> {
  const pl = language === 'pl';
  await expectPageLanguage(phone, language);
  await expect(phone.getByRole('heading')).toHaveText(
    pl ? 'Zamknięci w Warsztacie' : 'Locked in the Workshop',
  );
  await expect(phone.getByTestId('phone-status')).toHaveText(pl ? 'Połączono' : 'Connected');
  await expect(phone.locator('label')).toHaveText(
    pl ? ['Kod z telewizora', 'Twoje imię'] : ['Code from the TV', 'Your name'],
  );
  await expect(phone.getByTestId('join-button')).toHaveText(pl ? 'Dołącz' : 'Join');
  await expect(phone.getByTestId('language-button')).toHaveText(pl ? 'English' : 'Polski');
}

test('the join form switches its language and keeps what was typed', async ({ browser }) => {
  const phone = await openPhone(browser, '/phone/');
  const code = phone.getByTestId('code-input');
  const name = phone.getByTestId('name-input');
  const error = phone.getByTestId('code-error');
  const languageButton = phone.getByTestId('language-button');
  await expectJoinForm(phone, 'pl');

  await code.fill('XXXX');
  await name.fill('Ola');
  await languageButton.tap();
  await expectJoinForm(phone, 'en');
  await expect(code).toHaveValue('XXXX');
  await expect(name).toHaveValue('Ola');

  await phone.getByTestId('join-button').tap();
  await expect(error).toHaveText('That is not the code. Copy the 4 letters from the TV.');
  await languageButton.tap();
  await expect(error).toHaveText('To nie ten kod. Przepisz 4 litery z telewizora.');
  await expect(name).toHaveValue('Ola');
  await expectJoinForm(phone, 'pl');

  await languageButton.tap();
  await phone.reload();
  await expectJoinForm(phone, 'en');
  expectNoProblems(phone);
});

test('a joined player switches only their own phone and stays in the lobby', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  const kuba = await openPhone(browser, path);
  await joinAs(ola, 'Ola');
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  await expect(ola.getByTestId('waiting-name')).toHaveText('Cześć, Ola!');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola']);

  await ola.getByTestId('language-button').tap();
  await expect(ola.getByTestId('waiting-name')).toHaveText('Hi, Ola!');
  await expect(ola.getByTestId('waiting')).toContainText('At least 2 elves are needed');
  await expect(ola.getByTestId('phone-status')).toHaveText('Connected');
  await expectPageLanguage(ola, 'en');

  await expect(kuba.getByTestId('join-button')).toHaveText('Dołącz');
  await expectPageLanguage(kuba, 'pl');
  await expect(tv.getByTestId('tv-elves')).toHaveText('Elfy w warsztacie');
  await expectPageLanguage(tv, 'pl');

  // Kuba's join gives a message wrongly sent by Ola's phone the time to show up, and the order shows she never left.
  await joinAs(kuba, 'Kuba');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
  await expect(kuba.getByTestId('choose')).toContainText('Wybierz elfa');
  const { opened, sent } = socketActivity(ola);
  expect(opened).toBe(1);
  expect(sent.map((frame) => (JSON.parse(frame) as { t: string }).t)).toEqual(['join', 'chooseElf', 'ready']);
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

const tvTexts = {
  pl: {
    'tv-language': 'English · L',
    'tv-tagline': 'Gra na święta · 2–6 graczy',
    'tv-title': 'Zamknięci w Warsztacie',
    'tv-description':
      'Telewizor pokazuje pokój, a telefon jest twoim padem. To, co na nim widzisz, wiesz tylko ty.',
    'tv-go-to': 'Wejdź na',
    'tv-type-code': 'i wpisz kod',
    'tv-elves': 'Elfy w warsztacie',
  },
  en: {
    'tv-language': 'Polski · L',
    'tv-tagline': 'A Christmas game · 2–6 players',
    'tv-title': 'Locked in the Workshop',
    'tv-description':
      'The TV shows the room and your phone is your gamepad. What you see on it, only you know.',
    'tv-go-to': 'Go to',
    'tv-type-code': 'and type the code',
    'tv-elves': 'Elves in the workshop',
  },
} as const;

async function expectTvTexts(tv: Page, language: 'pl' | 'en'): Promise<void> {
  // One question for all texts: each one waits for a frame of the canvas, which is slow without a graphics card.
  const shown = (): Promise<Record<string, string | null | undefined>> =>
    tv.evaluate(
      (testIds) =>
        Object.fromEntries(
          testIds.map((id) => [id, document.querySelector(`[data-testid="${id}"]`)?.textContent]),
        ),
      Object.keys(tvTexts[language]),
    );
  await expect.poll(shown).toEqual(tvTexts[language]);
  await expectPageLanguage(tv, language);
}

test('the tv switches its language with a key and with a click', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  for (const name of ['Ola', 'Kuba']) await joinAs(await openPhone(browser, path), name);
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
  await expectTvTexts(tv, 'pl');
  await expect(tv.getByTestId('tv-empty')).toHaveText(Array<string>(4).fill('Czekamy na elfa…'));

  const canvas = tv.locator('canvas');
  const unchanged = ['tv-join-url', 'tv-address', 'tv-room-code', 'tv-counter', 'tv-player'];
  const lobby = (): Promise<string[][]> =>
    Promise.all(unchanged.map((testId) => tv.getByTestId(testId).allTextContents()));
  // The request to turn on the sound comes a moment after the page, and the first key takes it away; this test compares
  // only the language.
  await expect(tv.getByTestId('tv-sound-line')).not.toBeEmpty();
  await tv.keyboard.press('Shift');
  await expect(tv.getByTestId('tv-sound-line')).toBeEmpty();
  const lobbyBefore = await lobby();
  const polishPicture = await picture(tv, CANVAS);

  await tv.keyboard.press('l');
  await expectTvTexts(tv, 'en');
  await expect(tv.getByTestId('tv-empty')).toHaveText(Array<string>(4).fill('Waiting for an elf…'));
  expect(await lobby()).toEqual(lobbyBefore);
  await expect.poll(() => changedPixels(tv, polishPicture, CANVAS)).toBeGreaterThan(0);

  // The same picture again also proves that the first one was the complete Polish lobby.
  await tv.keyboard.press('L');
  await expectTvTexts(tv, 'pl');
  await expect.poll(() => changedPixels(tv, polishPicture, CANVAS)).toBe(0);

  // The label in the top right corner of the canvas, which is 1280×720 here.
  await canvas.click({ position: { x: 1150, y: 50 } });
  await expectTvTexts(tv, 'en');
  await tv.reload();
  await expectTvTexts(tv, 'en');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba']);
  expectNoProblems(tv);
});
