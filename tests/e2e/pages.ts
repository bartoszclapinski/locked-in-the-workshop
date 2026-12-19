import {
  devices,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type ViewportSize,
} from '@playwright/test';
import type { ElfId } from '../../src/shared/lobby/elves';

/** Page errors and console errors collected since the page was opened. */
const problems = new WeakMap<Page, string[]>();

/** What the page did on the network since it was opened. */
export interface SocketActivity {
  opened: number;
  sent: string[];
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
  const activity: SocketActivity = { opened: 0, sent: [] };
  activities.set(page, activity);
  page.on('websocket', (socket) => {
    activity.opened++;
    socket.on('framesent', ({ payload }) => activity.sent.push(payload.toString()));
  });
  await page.goto(path);
  return page;
}

export function expectNoProblems(page: Page): void {
  expect(problems.get(page)).toEqual([]);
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
): Promise<(type: 'touchStart' | 'touchEnd', touchPoints: TouchPoint[]) => Promise<unknown>> {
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

export interface Player {
  name: string;
  elf: ElfId;
}

const PAIR: readonly Player[] = [
  { name: 'Ola', elf: 'strongman' },
  { name: 'Kuba', elf: 'tiny' },
];

/** One phone for every player, in this order, all ready. */
async function readyPlayers(browser: Browser, tv: Page, players: readonly Player[]): Promise<Page[]> {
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
): Promise<Page[]> {
  const phones = await readyPlayers(browser, tv, players);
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

/** How many pixels of the part of the canvas have (almost) this color. */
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

/** A part of the canvas, for `changedPixels`. */
export async function picture(tv: Page, part: Part): Promise<string> {
  // The viewport of the TV is as big as the canvas, so the coordinates are the same.
  return (await tv.screenshot({ clip: part })).toString('base64');
}

/** How many pixels of this part look different now than in the earlier `picture` of the same part. */
export async function changedPixels(tv: Page, before: string, part: Part): Promise<number> {
  return tv.evaluate(
    async ({ pngs, tolerance }) => {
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
      let count = 0;
      for (let i = 0; i < a.length; i += 4) {
        if ([0, 1, 2].some((channel) => Math.abs((a[i + channel] ?? 0) - (b[i + channel] ?? 0)) > tolerance))
          count++;
      }
      return count;
    },
    { pngs: [before, await picture(tv, part)], tolerance: COLOR_TOLERANCE },
  );
}
