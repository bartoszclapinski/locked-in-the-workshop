import { expect, test, type Page } from '@playwright/test';
import { familyRooms } from '../../src/server/testServer';
import { playOnOwnServer } from './ownServer';
import {
  expectNoProblems,
  openKeypad,
  openTv,
  pressAction,
  startedPlayers,
  tapKeys,
  walkOlaToTheSafe,
} from './pages';

// The vibration of the phones. Chromium's own `vibrate` is replaced by a recorder; Ada's phone has none, as an iPhone.

// The Packing Room of the first version, where `walkOlaToTheSafe` and `CODE` work.
playOnOwnServer(3116, familyRooms('packing-room-v1', 'parcel-warehouse'));

// A page left open would stay in the lobby of the next test.
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Ola and Kuba as in `safe.spec.ts`, where `walkOlaToTheSafe` starts. */
const PLAYERS = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
  { name: 'Ada', elf: 'strongman' },
] as const;

const recordVibrations = (phone: Page): Promise<void> =>
  phone.evaluate(() => {
    const recorded = window as unknown as { vibrations: unknown[] };
    recorded.vibrations = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: (pattern: unknown): boolean => {
        recorded.vibrations.push(pattern);
        return true;
      },
    });
  });
const vibrations = (phone: Page): Promise<unknown[]> =>
  phone.evaluate(() => (window as unknown as { vibrations: unknown[] }).vibrations);

test('a phone buzzes only when something only for its player appears', async ({ browser }) => {
  const tv = await openTv(browser);
  const [ola, kuba, ada] = (await startedPlayers(browser, tv, PLAYERS, async ([first, second, third]) => {
    if (!first || !second || !third) throw new Error('a phone is missing');
    await recordVibrations(first);
    await recordVibrations(second);
    await third.evaluate(() => {
      delete (Navigator.prototype as { vibrate?: unknown }).vibrate;
    });
  })) as [Page, Page, Page];
  expect(await vibrations(ola)).toEqual([]);

  // "Next to you" changes, which is no news.
  await walkOlaToTheSafe(ola);
  expect(await vibrations(ola)).toEqual([]);

  await openKeypad(ola, 'magnifier');
  await expect.poll(() => vibrations(ola)).toEqual([50]);
  expect(await vibrations(kuba)).toEqual([]);

  // A wrong code and typed digits are no news either.
  await ola.waitForTimeout(400);
  await tapKeys(ola, '0', '0', '0', '0', 'ok', '1', '2');
  await ola.waitForTimeout(400);
  expect(await vibrations(ola)).toEqual([50]);

  await ola.getByTestId('keypad-close').tap();
  await pressAction(kuba);
  await expect(kuba.getByTestId('toast')).not.toBeEmpty();
  await expect.poll(() => vibrations(kuba)).toEqual([50]);
  expect(await vibrations(ola)).toEqual([50]);

  await pressAction(ada);
  await expect(ada.getByTestId('toast')).not.toBeEmpty();
  for (const page of [tv, ola, kuba, ada]) expectNoProblems(page);
});
