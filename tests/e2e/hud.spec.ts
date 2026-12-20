import { expect, test, type Page } from '@playwright/test';
import { palette } from '../../src/client/common/palette';
import { BULBS, SAFE_DOT, WINDOW } from '../../src/client/tv/decorColors';
import { wallDecorShapes } from '../../src/client/tv/wallDecor';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { familyRooms } from '../../src/server/testServer';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvRoomView } from '../../src/shared/game/tvView';
import { drawnTexts, lobbyWith, openFakeTv } from './fakeTv';
import { playOnOwnServer } from './ownServer';
import {
  CANVAS,
  changedOutside,
  changedPixels,
  chooseLevel,
  codeOn,
  colorsAt,
  countAllPixels,
  drawn,
  expectNoProblems,
  openKeypad,
  openTv,
  picture,
  socketActivity,
  startedPlayers,
  takesTaps,
  tapKeys,
  TIMER_PILL,
  walkOlaToTheSafe,
  type Part,
  type Player,
} from './pages';

// The number and the name of the room, the timer and the safe at the top of the TV, and the decorations of the walls.

playOnOwnServer(3112, familyRooms('packing-room-v1', 'parcel-warehouse'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** Ola is the host. */
const PLAYERS = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
] as const satisfies readonly Player[];

/** The walk of 6 seconds and some time for a slow machine. */
const AFTER_THE_WALK = { timeout: 10_000 };

/** The pill of the safe, left of the timer, with room for the longest text. */
const SAFE_PILL: Part = { x: 820, y: 42, width: 272, height: 36 };
/** The number and the name of the room. */
const NAME_PLACE: Part = { x: 40, y: 26, width: 360, height: 72 };

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

async function timerSeconds(tv: Page): Promise<number> {
  const text = (await tv.getByTestId('tv-timer').textContent()) ?? '';
  const [minutes, seconds] = text.split(':').map(Number);
  if (minutes === undefined || seconds === undefined) throw new Error(`not a time: ${text}`);
  return minutes * 60 + seconds;
}

async function safeDots(tv: Page): Promise<{ locked: number; open: number }> {
  const [locked = 0, open = 0] = await countAllPixels(tv, [
    { part: SAFE_PILL, color: hex(SAFE_DOT.locked) },
    { part: SAFE_PILL, color: hex(SAFE_DOT.open) },
  ]);
  return { locked, open };
}

async function expectHud(tv: Page, number: string, name: string, safe: string | null): Promise<void> {
  await expect(tv.getByTestId('tv-room-number')).toHaveText(number);
  await expect(tv.getByTestId('tv-room-name')).toHaveText(name);
  if (safe === null) await expect(tv.getByTestId('tv-safe')).toHaveCount(0);
  else await expect(tv.getByTestId('tv-safe')).toHaveText(safe);
  await expect(tv.getByTestId('tv-timer')).toHaveText(/^\d\d:\d\d$/);
}

test('the room, the time and the safe through two rooms of the family', async ({ browser }) => {
  test.setTimeout(120_000);
  const tv = await openTv(browser);
  const [ola, kuba] = await startedPlayers(browser, tv, PLAYERS, async ([host]) => {
    if (host) await chooseLevel(host, 'easy');
  });
  if (!ola || !kuba) throw new Error('a phone is missing');

  await test.step('the first room in both languages, and the timer does not go back', async () => {
    await expectHud(tv, 'Pokój 1', 'Pakowalnia', 'Sejf zamknięty');
    const before = await timerSeconds(tv);
    await tv.keyboard.press('l');
    await expectHud(tv, 'Room 1', 'Packing Room', 'Safe locked');
    expect(await timerSeconds(tv)).toBeGreaterThanOrEqual(before);
    await tv.keyboard.press('l');
    await expectHud(tv, 'Pokój 1', 'Pakowalnia', 'Sejf zamknięty');
  });

  await test.step('nobody moves for 5 s: the timer goes on, and no frame comes', async () => {
    await drawn(tv);
    const frames = socketActivity(tv).received;
    const before = await timerSeconds(tv);
    await tv.waitForTimeout(5000);
    expect(Math.abs((await timerSeconds(tv)) - before - 5)).toBeLessThanOrEqual(1);
    expect(socketActivity(tv).received).toBe(frames);
  });

  await test.step('the safe opens: its text, its state and the color of its dot', async () => {
    await tv.locator('[data-testid="tv-safe"][data-safe="locked"]').waitFor();
    const locked = await safeDots(tv);
    expect(locked.locked).toBeGreaterThan(100);
    expect(locked.open).toBe(0);
    await walkOlaToTheSafe(ola);
    await openKeypad(ola);
    await tapKeys(ola, ...codeOn('easy'), 'ok');
    await takesTaps(ola, 'pad');
    await expect(tv.getByTestId('tv-safe')).toHaveText('Sejf otwarty');
    await expect(tv.getByTestId('tv-safe')).toHaveAttribute('data-safe', 'open');
    await expect.poll(async () => (await safeDots(tv)).locked).toBe(0);
    expect((await safeDots(tv)).open).toBeGreaterThan(100);
  });

  await test.step('the second room has its number and name, and no safe', async () => {
    await ola.getByTestId('action-button').tap();
    await expect(ola.getByTestId('done')).toBeVisible();
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('next-room-button').tap();
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', AFTER_THE_WALK);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', 'parcel-warehouse');
    await expectHud(tv, 'Pokój 2', 'Magazyn paczek', null);
    expect(await timerSeconds(tv)).toBeLessThanOrEqual(2);
    expect(await safeDots(tv)).toEqual({ locked: 0, open: 0 });
  });
  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});

// The same with a fake server, which shows what a game would take long to reach.

/** The room at its start, after 65 s; with `flags` as if they had been set. */
const room = (id: string, flags: readonly string[] = []): TvRoomView & { scene: 'room' } => {
  const file = loadRoom(id, ROOMS_DIR);
  const { game, lobby } = new Play(file, 2);
  const view = viewForTv({ ...game, flags: [...game.flags, ...flags] }, lobby, file, {
    ...TEST_ROOM_INFO,
    now: 65_000,
  });
  if (view.scene !== 'room') throw new Error(`${id} is not open`);
  return view;
};

test('without a connection only the timer stays, and it goes on, in both languages', async ({ browser }) => {
  const { tv, show, lose } = await openFakeTv(browser, lobbyWith(['Ola', 'Kuba']));
  await show(room('packing-room-v1'));
  await expectHud(tv, 'Pokój 1', 'Pokój testowy', 'Sejf zamknięty');
  await lose();
  for (const status of [
    'Brak połączenia z serwerem – ponowne łączenie…',
    'No connection to the server – reconnecting…',
  ]) {
    await expect(tv.getByTestId('tv-status')).toHaveText(status);
    for (const testId of ['tv-room-number', 'tv-room-name', 'tv-safe']) {
      await expect(tv.getByTestId(testId)).toHaveCount(0);
    }
    const before = await timerSeconds(tv);
    await expect.poll(() => timerSeconds(tv), { timeout: 3000 }).toBeGreaterThan(before);
    await tv.keyboard.press('l');
  }
  expectNoProblems(tv, /WebSocket/);
});

test('while the time goes on, only its digits are drawn again, and nothing else moves', async ({
  browser,
}) => {
  const { tv, show } = await openFakeTv(browser, lobbyWith(['Ola', 'Kuba']));
  await show(room('packing-room-v1'));
  await tv.waitForTimeout(500);
  const whole = await picture(tv, CANVAS);
  const edges: Part[] = [
    { ...TIMER_PILL, height: 8 },
    { ...TIMER_PILL, y: TIMER_PILL.y + TIMER_PILL.height - 8, height: 8 },
    { ...TIMER_PILL, width: 18 },
  ];
  const before = await Promise.all(edges.map((part) => picture(tv, part)));
  const from = Date.now();
  await tv.waitForTimeout(3000);
  const texts = (await drawnTexts(tv)).filter(({ at }) => at >= from).map(({ text }) => text);
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) expect(text).toMatch(/^\d$/);
  expect(await changedOutside(tv, whole, TIMER_PILL)).toBe(0);
  for (const [i, part] of edges.entries()) expect(await changedPixels(tv, before[i] ?? '', part)).toBe(0);
  expectNoProblems(tv);
});

test('in a dark room the HUD is as in the light, and the garland and the window only come with the light', async ({
  browser,
}) => {
  const dark = room('boiler-room');
  const lit = room('boiler-room', ['steamOn']);
  const shapes = wallDecorShapes(dark.room, dark.objects);
  const middle = ({ points }: { points: readonly { x: number; y: number }[] }) => ({
    x: Math.round(points.reduce((sum, { x }) => sum + x, 0) / points.length),
    y: Math.round(points.reduce((sum, { y }) => sum + y, 0) / points.length),
  });
  const decorColors: number[] = [...BULBS, ...Object.values(WINDOW)];
  const decor = shapes
    .filter(({ fill, points }) => decorColors.includes(fill) && points.length > 2)
    .map((shape) => ({ ...middle(shape), color: hex(shape.fill) }));
  expect(decor.length).toBeGreaterThan(40);
  const hudPixels = (tv: Page) =>
    countAllPixels(tv, [
      { part: NAME_PLACE, color: palette.gold.css },
      { part: NAME_PLACE, color: palette.cream.css },
      { part: { ...TIMER_PILL, width: 18 }, color: palette.cream.css },
    ]);
  /** How many of the bulbs and parts of the window have their own color in their middle; the furniture covers some. */
  const seen = async (tv: Page): Promise<number> => {
    const colors = await colorsAt(tv, CANVAS, decor);
    return decor.filter(({ color }, i) => colors[i] === color).length;
  };

  const { tv, show } = await openFakeTv(browser, lobbyWith(['Ola', 'Kuba']));
  await show(dark);
  await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-dark', 'true');
  await expect
    .poll(async () => new Set(await colorsAt(tv, CANVAS, decor)))
    .toEqual(new Set([palette.edge.css]));
  const hudInDark = await hudPixels(tv);
  for (const count of hudInDark) expect(count).toBeGreaterThan(100);

  await show(lit);
  await expect(tv.getByTestId('tv-room')).not.toHaveAttribute('data-dark');
  await expect.poll(() => seen(tv)).toBeGreaterThan(decor.length * 0.8);
  expect(await hudPixels(tv)).toEqual(hudInDark);
  expectNoProblems(tv);
});
