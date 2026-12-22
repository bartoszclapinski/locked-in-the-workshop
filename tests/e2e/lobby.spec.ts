import { expect, test, type WebSocketRoute } from '@playwright/test';
import codes from '../../content/room-codes.json' with { type: 'json' };
import { palette } from '../../src/client/common/palette';
import { strings as commonStrings } from '../../src/client/common/strings';
import { loadAdventure } from '../../src/server/adventureFile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { MAX_NAME_LENGTH } from '../../src/shared/lobby/playerName';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import { normalizeRoomCode } from '../../src/shared/lobby/roomCode';
import { E2E_PORT } from './e2ePort';
import {
  SEAT_ENDS,
  drawn,
  edgesOf,
  expectNoProblems,
  joinAs,
  joinPath,
  openPhone,
  openTv,
  openTvPage,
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
    `http://192.168.1.20:${E2E_PORT}/phone/?room=${normalizeRoomCode(code)}`,
  );
  await expect(tv.getByTestId('tv-address')).toHaveText(`192.168.1.20:${E2E_PORT}`);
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

test('the level is under the hint and covers nothing, with any number of players', async ({ browser }) => {
  // A fake server, so that the level and the players can be anything.
  let socket: WebSocketRoute | undefined;
  const show = (count: number, level: Level, nextRoom?: LocalizedText): void => {
    const players = ELF_IDS.slice(0, count).map((elf, i) => ({
      ...{
        id: `p${i + 1}`,
        name: `${'W'.repeat(MAX_NAME_LENGTH)} ${i + 1}`,
        elf,
        ready: true,
        connected: true,
      },
    }));
    const msg: ServerToTvMessage = {
      ...{ v: PROTOCOL_VERSION, t: 'lobbyInfo', room: 'MRÓZ', level, players },
      joinUrl: 'http://192.168.1.20:3100/phone/?room=MROZ',
      ...{ hostId: players[0]?.id ?? null, canStart: count > 1 },
      ...(nextRoom === undefined ? {} : { savedGame: { nextRoom, playOn: true } }),
    };
    socket?.send(JSON.stringify(msg));
  };
  const tv = await openTvPage(browser, {}, async (page) => {
    await page.routeWebSocket(/\/ws/, (route) => {
      socket = route;
      show(0, 'normal');
    });
  });
  await expect(tv.getByTestId('tv-status')).toHaveText('');
  const rooms = loadAdventure().floors.flatMap((floor) => floor.rooms.map(({ name }) => name));
  const cases: [number, Level, LocalizedText?][] = [
    ...[0, 1, 2, 3, 4, 5, 6].map((count): [number, Level] => [count, 'normal']),
    ...LEVELS.map((level): [number, Level] => [6, level]),
    // A saved game, with every room of the family.
    ...rooms.flatMap((room) => LEVELS.map((level): [number, Level, LocalizedText] => [6, level, room])),
  ];
  /** Everything under the hint, also next to the column. */
  const UNDER_THE_HINT = { x: 640, y: 649, width: 640, height: 71 };
  for (const language of ['pl', 'en'] as const) {
    if (language === 'en') await tv.keyboard.press('l');
    const t = commonStrings[language];
    for (const [count, level, nextRoom] of cases) {
      const where = `${count} players, ${level}, ${nextRoom?.pl ?? 'no saved game'}, ${language}`;
      show(count, level, nextRoom);
      await expect(tv.getByTestId('tv-counter'), where).toHaveText(`${count} / 6`);
      await expect(tv.getByTestId('tv-level'), where).toHaveText(
        nextRoom === undefined ? t.levelIs(t[level]) : t.nextIs(nextRoom[language], t[level]),
      );
      await drawn(tv);
      const { left, top, right, bottom } = await edgesOf(tv, UNDER_THE_HINT, palette.soft.css);
      expect(left, where).toBeGreaterThanOrEqual(696);
      expect(right, where).toBeLessThanOrEqual(1208);
      expect(top, where).toBeGreaterThan(652);
      expect(bottom, where).toBeLessThan(690);
      // Capital letters of 24 px are about 17 px high.
      expect(bottom - top, where).toBeGreaterThanOrEqual(16);
    }
  }
  expectNoProblems(tv);
});
