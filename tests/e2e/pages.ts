import {
  devices,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type ViewportSize,
} from '@playwright/test';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import type { ElfId } from '../../src/shared/lobby/elves';
import type { Level } from '../../src/shared/lobby/level';
import { codeIn } from '../../src/shared/rooms/testCodes';

/** Page errors and console errors collected since the page was opened. */
const problems = new WeakMap<Page, string[]>();

/** What the page did on the network since it was opened. */
export interface SocketActivity {
  opened: number;
  sent: string[];
  received: number;
}

const activities = new WeakMap<Page, SocketActivity>();

/** Runs before the page is opened, e.g. to put a fake server behind it. */
type Prepare = (page: Page) => Promise<void>;

async function openPage(browser: Browser, options: object, path: string, prepare?: Prepare): Promise<Page> {
  // An English browser, because the game must start in Polish anyway.
  const context = await browser.newContext({ ...options, locale: 'en-US' });
  return openTabIn(context, path, prepare);
}

/** A new page that shares the storage with the other pages of the context. */
async function openTabIn(context: BrowserContext, path: string, prepare?: Prepare): Promise<Page> {
  const page = await context.newPage();
  await prepare?.(page);
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', (err) => found.push(err.message));
  page.on('console', (msg) => msg.type() === 'error' && found.push(msg.text()));
  const activity: SocketActivity = { opened: 0, sent: [], received: 0 };
  activities.set(page, activity);
  page.on('websocket', (socket) => {
    activity.opened++;
    socket.on('framesent', ({ payload }) => activity.sent.push(payload.toString()));
    socket.on('framereceived', () => activity.received++);
  });
  await page.goto(path);
  return page;
}

/** `expected` is for what the test causes itself, e.g. a lost connection. */
export function expectNoProblems(page: Page, expected?: RegExp): void {
  const found = problems.get(page);
  expect(expected ? found?.filter((text) => !expected.test(text)) : found).toEqual([]);
}

export function socketActivity(page: Page): SocketActivity {
  const activity = activities.get(page);
  if (!activity) throw new Error('the page was not opened with openTv or openPhone');
  return activity;
}

/** Everything this phone has sent, parsed. */
export function sentMessages(phone: Page): { t: string; dir?: string }[] {
  return socketActivity(phone).sent.map((frame) => JSON.parse(frame) as { t: string; dir?: string });
}

/** How many messages of this type the phone has sent. */
export const sentCount = (phone: Page, type: string): number =>
  sentMessages(phone).filter(({ t }) => t === type).length;

export const actionsSent = (phone: Page): number => sentCount(phone, 'action');

export interface TouchPoint {
  x: number;
  y: number;
  id: number;
}

/** Fingers that can stay on the screen; `touchscreen.tap` lifts them at once. */
export async function fingersOf(
  phone: Page,
): Promise<
  (
    type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
    touchPoints: TouchPoint[],
  ) => Promise<unknown>
> {
  const session = await phone.context().newCDPSession(phone);
  return (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
}

/** Longer than a seat waits for its player here (4 s, see `playwright.config.ts`). */
export const SEAT_ENDS = { timeout: 10_000 };

interface TvWindow {
  viewport?: ViewportSize;
  /** `devicePixelRatio`. */
  ratio?: number;
  /** E.g. `?picture=720`. */
  query?: string;
}

/** A TV page in any state of the game. Only the default window has one pixel of the drawing for one of the layout. */
export function openTvPage(browser: Browser, window: TvWindow = {}, prepare?: Prepare): Promise<Page> {
  const { viewport = { width: 1280, height: 720 }, ratio = 1, query = '' } = window;
  return openPage(browser, { viewport, deviceScaleFactor: ratio }, `/tv/${query}`, prepare);
}

/** The server is shared by all tests, so this waits until the seats of the previous test end. */
export async function openTv(browser: Browser, window?: TvWindow): Promise<Page> {
  const tv = await openTvPage(browser, window);
  await expect(tv.getByTestId('tv-counter')).toHaveText('0 / 6', SEAT_ENDS);
  return tv;
}

/** `path` is `/phone/` or the path and query from the QR code. */
export function openPhone(
  browser: Browser,
  path: string,
  viewport: ViewportSize = devices['Pixel 7'].viewport,
  prepare?: Prepare,
): Promise<Page> {
  return openPage(browser, { ...devices['Pixel 7'], viewport }, path, prepare);
}

/** Another page in the browser of this phone, which itself may be closed already. */
export function openTab(phone: Page, path: string): Promise<Page> {
  return openTabIn(phone.context(), path);
}

export async function roomCode(tv: Page): Promise<string> {
  const code = tv.getByTestId('tv-room-code');
  await expect(code).toHaveText(/^\p{Lu}{4}$/u);
  return (await code.textContent()) ?? '';
}

/** Path and query of the address in the QR code; its host is a LAN address the test machine does not have. */
export async function joinPath(tv: Page): Promise<string> {
  const url = new URL((await tv.getByTestId('tv-join-url').textContent()) ?? '');
  return url.pathname + url.search;
}

export async function joinAs(phone: Page, name: string): Promise<void> {
  await phone.getByTestId('name-input').fill(name);
  await phone.getByTestId('join-button').tap();
}

/** Takes a free elf on the choice screen and waits until it belongs to this phone. */
export async function takeElf(phone: Page, elf: ElfId): Promise<void> {
  const row = phone.getByTestId(`elf-${elf}`);
  await row.tap();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
}

/** Confirms the elf and waits for the waiting screen. */
export async function tapReady(phone: Page): Promise<void> {
  await phone.getByTestId('ready-button').tap();
  await expect(phone.getByTestId('waiting')).toBeVisible();
}

/** The host taps the level on the waiting screen and waits until it is marked. */
export async function chooseLevel(host: Page, level: Level): Promise<void> {
  const button = host.getByTestId(`level-${level}`);
  await button.tap();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

export interface Player {
  name: string;
  elf: ElfId;
}

const PAIR: readonly Player[] = [
  { name: 'Ola', elf: 'strongman' },
  { name: 'Kuba', elf: 'tiny' },
];

/** One phone for every player, in this order, all ready. */
export async function readyPlayers(browser: Browser, tv: Page, players: readonly Player[]): Promise<Page[]> {
  const path = await joinPath(tv);
  const phones: Page[] = [];
  for (const { name, elf } of players) {
    const phone = await openPhone(browser, path);
    await joinAs(phone, name);
    await takeElf(phone, elf);
    await tapReady(phone);
    phones.push(phone);
  }
  return phones;
}

function pairOf([ola, kuba]: Page[]): { ola: Page; kuba: Page } {
  if (!ola || !kuba) throw new Error('a phone is missing');
  return { ola, kuba };
}

/** Ola (host, Strongman) and Kuba (Tiny), both ready. */
export async function readyPair(browser: Browser, tv: Page): Promise<{ ola: Page; kuba: Page }> {
  return pairOf(await readyPlayers(browser, tv, PAIR));
}

/** These players after Start, with pads that already take taps. The first one is the host. */
export async function startedPlayers(
  browser: Browser,
  tv: Page,
  players: readonly Player[],
  beforeStart?: (phones: Page[]) => Promise<void>,
): Promise<Page[]> {
  const phones = await readyPlayers(browser, tv, players);
  await beforeStart?.(phones);
  await phones[0]?.getByTestId('start-button').tap();
  for (const phone of phones) {
    await expect(phone.getByTestId('pad')).toBeVisible();
    await expect(phone.getByTestId('pad')).not.toHaveAttribute('inert');
  }
  return phones;
}

/** The pair of `readyPair` after Start. */
export async function startedPair(browser: Browser, tv: Page): Promise<{ ola: Page; kuba: Page }> {
  return pairOf(await startedPlayers(browser, tv, PAIR));
}

/** When each phone pressed Action last. */
const pressedAt = new WeakMap<Page, number>();

/** Until a press of Action is a deliberate one: the server ignores a second tap of the same player that is too early. */
export async function pauseAfterAction(phone: Page): Promise<void> {
  const missing = (pressedAt.get(phone) ?? -Infinity) + DOUBLE_TAP_MS + 50 - performance.now();
  if (missing > 0) await phone.waitForTimeout(missing);
}

/** Every second press of the same phone without a step in between must be one of these. */
export async function pressAction(phone: Page): Promise<void> {
  await pauseAfterAction(phone);
  await phone.getByTestId('action-button').tap();
  pressedAt.set(phone, performance.now());
}

// The safe of the packing room.

export const WITHIN_A_SECOND = { timeout: 1000 };
/** The default limit of Playwright, where the spec sets no time or the step is only a preparation. */
export const NO_HURRY = {};
/** Opens the safe of the packing room, because the server of the tests has a fixed seed. */
export const codeOn = (level: Level): string => codeIn(loadRoom('packing-room-v1', ROOMS_DIR, level));
export const CODE = codeOn('normal');

export async function walk(phone: Page, ...dirs: string[]): Promise<void> {
  for (const dir of dirs) await phone.getByTestId(`arrow-${dir}`).tap();
}

/** Ola at (6, 0), from where the door can be used, too. */
export async function walkOlaToTheSafe(ola: Page): Promise<void> {
  await walk(ola, 'ne');
  await expect(ola.getByTestId('nearby')).toHaveText('Sejf');
}

/** Waits until the new screen takes taps. */
export async function takesTaps(
  phone: Page,
  screen: 'pad' | 'keypad',
  limit: { timeout?: number } = WITHIN_A_SECOND,
): Promise<void> {
  await expect(phone.getByTestId(screen)).toBeVisible(limit);
  await expect(phone.getByTestId(screen)).not.toHaveAttribute('inert');
}

/** A preparation, unless the test gives a limit. */
export async function openKeypad(
  phone: Page,
  button: 'action' | 'magnifier' = 'action',
  limit: { timeout?: number } = NO_HURRY,
): Promise<void> {
  if (button === 'action') await pressAction(phone);
  else await phone.getByTestId('magnifier-button').tap();
  await takesTaps(phone, 'keypad', limit);
}

export async function tapKeys(phone: Page, ...keys: string[]): Promise<void> {
  for (const key of keys) await phone.getByTestId(`key-${key}`).tap();
}

/** Ola opens the safe with this code and goes out through the door. A preparation; other tests check how quick it is. */
export async function finish(ola: Page, code = CODE): Promise<void> {
  await pressAction(ola);
  await takesTaps(ola, 'keypad', NO_HURRY);
  await tapKeys(ola, ...code, 'ok');
  await takesTaps(ola, 'pad', NO_HURRY);
  await pressAction(ola);
  await expect(ola.getByTestId('done')).toBeVisible();
}

/** The size of the drawing on the TV, in its own pixels. */
export const drawingSize = (tv: Page): Promise<ViewportSize> =>
  tv.locator('canvas').evaluate((el: HTMLCanvasElement) => ({ width: el.width, height: el.height }));

/** A part of the 1280×720 canvas. */
export interface Part {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The 40×70 px an elf takes when its feet are at this pixel. */
export const elfPlace = (x: number, y: number): Part => ({ x: x - 20, y: y - 70, width: 40, height: 70 });

// Starting tiles in the packing room; the pixels are in the spec 005.
export const STRONGMAN_PLACE = elfPlace(616, 452);
export const TINY_PLACE = elfPlace(616, 500);
export const KEEN_EAR_PLACE = elfPlace(856, 428);

/** The first place in the lobby, as drawn by `LobbyScene`. */
export const FIRST_TILE: Part = { x: 696, y: 130, width: 249, height: 132 };
/** The whole screen of the TV. */
export const CANVAS: Part = { x: 0, y: 0, width: 1280, height: 720 };
/** The floor, the walls and the elves, without the strip, the language label and the status. */
export const ROOM: Part = { x: 272, y: 78, width: 736, height: 536 };
/** Who is who, under the room. */
export const STRIP: Part = { x: 0, y: 632, width: 1280, height: 64 };

/** Graphics cards round colors a little differently in every frame, and nobody can see that. */
const COLOR_TOLERANCE = 3;

/** How many pixels of the part of the canvas have (almost) this color. Only in a window of 1280×720. */
export async function countPixels(tv: Page, part: Part, color: string): Promise<number> {
  const [count] = await countAllPixels(tv, [{ part, color }]);
  return count ?? 0;
}

/** The same for many parts of one picture, because making the picture takes most of the time. */
export async function countAllPixels(tv: Page, wanted: { part: Part; color: string }[]): Promise<number[]> {
  const png = (await tv.locator('canvas').screenshot()).toString('base64');
  return tv.evaluate(
    async ({ png, wanted, tolerance }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(image, 0, 0);
      return wanted.map(({ part, color }) => {
        const { data } = context.getImageData(part.x, part.y, part.width, part.height);
        const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (channels.every((value, channel) => Math.abs((data[i + channel] ?? 0) - value) <= tolerance))
            count++;
        }
        return count;
      });
    },
    { png, wanted, tolerance: COLOR_TOLERANCE },
  );
}

/** After the last room: the host, who is first, starts the adventure again, and everybody keeps the elf. */
export async function playAgain(phones: readonly Page[]): Promise<void> {
  const [host] = phones;
  if (!host) throw new Error('no players');
  await expect(host.getByTestId('done')).not.toHaveAttribute('inert');
  await host.getByTestId('play-again-button').tap();
  for (const phone of phones) {
    await expect(phone.getByTestId('choose')).toBeVisible();
    await expect(phone.getByTestId('choose')).not.toHaveAttribute('inert');
    await tapReady(phone);
  }
  await expect(host.getByTestId('start-button')).toBeEnabled();
  await expect(host.getByTestId('waiting')).not.toHaveAttribute('inert');
  await host.getByTestId('start-button').tap();
  for (const phone of phones) await takesTaps(phone, 'pad', NO_HURRY);
}

/** A part of the canvas, for `changedPixels`. Only in a window of 1280×720. */
export async function picture(tv: Page, part: Part): Promise<string> {
  // The viewport of the TV is as big as the canvas, so the coordinates are the same.
  return (await tv.screenshot({ clip: part })).toString('base64');
}

/** How many pixels of this part look different now than in the earlier `picture` of the same part. */
export async function changedPixels(tv: Page, before: string, part: Part): Promise<number> {
  return changedPixelsBut(tv, before, part, null);
}

/** The pill of the timer in a room, the only thing that changes by itself every second. */
export const TIMER_PILL: Part = { x: 1103, y: 34, width: 137, height: 52 };

/** As `changedPixels` of the whole canvas, but without one part of it, e.g. `TIMER_PILL`. */
export async function changedOutside(tv: Page, before: string, part: Part): Promise<number> {
  return changedPixelsBut(tv, before, CANVAS, part);
}

/** `but` is in the coordinates of the layout and must be inside `part`. */
async function changedPixelsBut(tv: Page, before: string, part: Part, but: Part | null): Promise<number> {
  const skipped = but && { ...but, x: but.x - part.x, y: but.y - part.y };
  return tv.evaluate(
    async ({ pngs, tolerance, skipped, part }) => {
      const [a, b] = await Promise.all(
        pngs.map(async (png) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('no 2d context');
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      if (!a || a.length !== b?.length) throw new Error('the pictures have different sizes');
      const width = part.width;
      const isSkipped = (i: number): boolean => {
        if (skipped === null) return false;
        const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
        const { x: left, y: top, width: w, height: h } = skipped;
        return x >= left && x < left + w && y >= top && y < top + h;
      };
      let count = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (isSkipped(i)) continue;
        if ([0, 1, 2].some((channel) => Math.abs((a[i + channel] ?? 0) - (b[i + channel] ?? 0)) > tolerance))
          count++;
      }
      return count;
    },
    { pngs: [before, await picture(tv, part)], tolerance: COLOR_TOLERANCE, skipped, part },
  );
}

// Windows other than 1280×720. Parts and results stay in pixels of the layout.

/** The place of a part of the layout in a drawing that is `scale` times bigger, in whole pixels. */
export function scaledPart({ x, y, width, height }: Part, scale: number): Part {
  const [left, top] = [Math.floor(x * scale), Math.floor(y * scale)];
  return {
    x: left,
    y: top,
    width: Math.ceil((x + width) * scale) - left,
    height: Math.ceil((y + height) * scale) - top,
  };
}

/** How much bigger than the layout the picture is on this page; its window must be 16:9. */
export const windowScale = (tv: Page): number => (tv.viewportSize()?.width ?? CANVAS.width) / CANVAS.width;

/** Waits until the canvas shows what the hidden texts already say; a new scene needs a few frames. */
export async function drawn(tv: Page): Promise<void> {
  await expect(tv.locator('canvas')).toBeVisible();
  await tv.evaluate(async () => {
    for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
  });
}

interface Pixels {
  width: number;
  height: number;
  at(x: number, y: number): [red: number, green: number, blue: number];
}

/** What is really on the screen in this part, in pixels of the screen. */
async function screenPixels(tv: Page, part: Part): Promise<Pixels> {
  const png = (await tv.screenshot({ clip: scaledPart(part, windowScale(tv)) })).toString('base64');
  const { width, height, base64 } = await tv.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const { width, height } = image;
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (!context) throw new Error('no 2d context');
    context.drawImage(image, 0, 0);
    const reader = new FileReader();
    const read = new Promise((resolve) => (reader.onload = resolve));
    reader.readAsDataURL(new Blob([context.getImageData(0, 0, width, height).data]));
    await read;
    return { width, height, base64: String(reader.result).split(',')[1] ?? '' };
  }, png);
  const data = Buffer.from(base64, 'base64');
  const channel = (i: number): number => data[i] ?? 0;
  return {
    width,
    height,
    at: (x, y) => {
      const i = 4 * (y * width + x);
      return [channel(i), channel(i + 1), channel(i + 2)];
    },
  };
}

/** How many pixels of the screen are between the dark and the bright color of this part, like the edges of letters. */
export async function blurredPixels(tv: Page, part: Part): Promise<number> {
  const { width, height, at } = await screenPixels(tv, part);
  const luminance = Array.from({ length: width * height }, (_, i) => {
    const [red, green, blue] = at(i % width, Math.floor(i / width));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
  const darkest = luminance.reduce((a, b) => Math.min(a, b));
  const range = luminance.reduce((a, b) => Math.max(a, b)) - darkest;
  // The background alone has no edges, so a number from it would mean nothing.
  if (range < 100) throw new Error('nothing bright on something dark in this part');
  return luminance.filter((value) => value > darkest + 0.1 * range && value < darkest + 0.9 * range).length;
}

export interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Around all pixels of the part that are closer to this color than to the one in its top left corner. */
export async function edgesOf(tv: Page, part: Part, color: string): Promise<Edges> {
  const scale = windowScale(tv);
  const { width, height, at } = await screenPixels(tv, part);
  const wanted = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const corner = at(0, 0);
  const distance = (a: readonly number[], b: readonly number[]): number =>
    Math.hypot(...a.map((value, i) => value - (b[i] ?? 0)));
  const box = { left: width, top: height, right: 0, bottom: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = at(x, y);
      if (distance(pixel, wanted) >= distance(pixel, corner)) continue;
      box.left = Math.min(box.left, x);
      box.top = Math.min(box.top, y);
      box.right = Math.max(box.right, x + 1);
      box.bottom = Math.max(box.bottom, y + 1);
    }
  }
  if (box.right === 0) throw new Error(`no ${color} in this part`);
  const from = scaledPart(part, scale);
  return {
    left: (from.x + box.left) / scale,
    top: (from.y + box.top) / scale,
    right: (from.x + box.right) / scale,
    bottom: (from.y + box.bottom) / scale,
  };
}

/** The colors in these places of the layout, as `#rrggbb`, from one picture of the part they are in. */
export async function colorsAt(tv: Page, part: Part, places: { x: number; y: number }[]): Promise<string[]> {
  const scale = windowScale(tv);
  const { at } = await screenPixels(tv, part);
  const from = scaledPart(part, scale);
  return places.map(({ x, y }) => {
    const color = at(Math.floor(x * scale) - from.x, Math.floor(y * scale) - from.y);
    return `#${color.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  });
}
