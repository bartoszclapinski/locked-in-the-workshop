import { expect, test } from '@playwright/test';
import codes from '../../content/room-codes.json' with { type: 'json' };
import { normalizeRoomCode } from '../../src/shared/lobby/roomCode';
import {
  SEAT_ENDS,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  roomCode,
  takeElf,
  tapReady,
} from './pages';

const WITHIN_A_SECOND = { timeout: 1000 };

// The server is shared: a phone left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('an empty lobby shows how to join', async ({ browser }) => {
  const tv = await openTv(browser);
  const code = await roomCode(tv);
  expect(codes).toContain(code);
  await expect(tv.getByTestId('tv-join-url')).toHaveText(
    `http://192.168.1.20:3100/phone/?room=${normalizeRoomCode(code)}`,
  );
  await expect(tv.getByTestId('tv-address')).toHaveText('192.168.1.20:3100');
  await expect(tv.getByTestId('tv-status')).toHaveText('');
  await expect(tv.getByTestId('tv-empty')).toHaveCount(6);
  await expect(tv.getByTestId('tv-player')).toHaveCount(0);
  await expect(tv.locator('canvas')).toBeVisible();
  expectNoProblems(tv);
});

test('two phones join from the QR code and show up on the tv', async ({ browser }) => {
  const tv = await openTv(browser);
  const path = await joinPath(tv);
  const ola = await openPhone(browser, path);
  const kuba = await openPhone(browser, path);
  await expect(ola.getByTestId('name-input')).toBeVisible();
  await expect(ola.getByTestId('code-input')).toBeHidden();

  await joinAs(ola, 'Ola');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola'], WITHIN_A_SECOND);
  await joinAs(kuba, 'Kuba');
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola', 'Kuba'], WITHIN_A_SECOND);
  await expect(tv.getByTestId('tv-counter')).toHaveText('2 / 6');
  await expect(tv.getByTestId('tv-empty')).toHaveCount(4);

  for (const phone of [ola, kuba]) {
    await expect(phone.getByTestId('choose')).toBeVisible();
    await expect(phone.getByTestId('join-form')).toBeHidden();
  }
  await takeElf(ola, 'strongman');
  await tapReady(ola);
  await expect(ola.getByTestId('waiting-name')).toHaveText('Cześć, Ola!');
  for (const page of [tv, ola, kuba]) expectNoProblems(page);

  await ola.context().close();
  const players = tv.getByTestId('tv-player');
  await expect(players.first()).toHaveAttribute('data-connected', 'false', WITHIN_A_SECOND);
  await expect(players).toHaveText(['Ola', 'Kuba']);
  await expect(players).toHaveText(['Kuba'], SEAT_ENDS);
  await expect(tv.getByTestId('tv-counter')).toHaveText('1 / 6');
});

test('a typed code: a wrong one is explained, the right one works without diacritics', async ({
  browser,
}) => {
  const tv = await openTv(browser);
  const code = normalizeRoomCode(await roomCode(tv));
  const phone = await openPhone(browser, '/phone/');

  await phone.getByTestId('code-input').fill('XXXX');
  await joinAs(phone, 'Ola');
  await expect(phone.getByTestId('code-error')).toHaveText('To nie ten kod. Przepisz 4 litery z telewizora.');
  await expect(phone.getByTestId('name-input')).toHaveValue('Ola');
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6');

  await phone.getByTestId('code-input').fill(` ${code.toLowerCase()} `);
  await phone.getByTestId('join-button').tap();
  await expect(phone.getByTestId('choose')).toBeVisible();
  await expect(tv.getByTestId('tv-player')).toHaveText(['Ola'], WITHIN_A_SECOND);
});

test('the button waits for a name', async ({ browser }) => {
  const tv = await openTv(browser);
  const phone = await openPhone(browser, await joinPath(tv));
  const button = phone.getByTestId('join-button');
  await expect(phone.getByTestId('phone-status')).toHaveText('Połączono');
  await expect(button).toBeDisabled();
  await phone.getByTestId('name-input').fill('   ');
  await expect(button).toBeDisabled();
  await phone.getByTestId('name-input').fill('Ola');
  await expect(button).toBeEnabled();
});
