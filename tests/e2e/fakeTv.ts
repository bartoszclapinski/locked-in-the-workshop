import { expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import type { TvView } from '../../src/shared/game/tvView';
import { ELF_IDS } from '../../src/shared/lobby/elves';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import { drawn, openTvPage } from './pages';

// A TV page with a fake server behind it, and the texts it draws on its canvas.

/** One text drawn on a canvas of the TV; `at` is `Date.now()`. */
export interface DrawnText {
  readonly text: string;
  readonly font: string;
  readonly at: number;
}

/** From now on the page remembers every text it draws. Phaser draws each new one twice, which does not matter here. */
export const recordTexts = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const texts: object[] = [];
    Object.assign(window, { drawnTexts: texts });
    const draw = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillText')?.value as (
      this: CanvasRenderingContext2D,
      ...args: unknown[]
    ) => void;
    CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: unknown[]) {
      // A line that was wrapped ends with a space.
      texts.push({ text: text.trim(), font: this.font, at: Date.now() });
      draw.call(this, text, ...rest);
    };
  });

export const drawnTexts = (tv: Page): Promise<DrawnText[]> =>
  tv.evaluate(() => (window as unknown as { drawnTexts: DrawnText[] }).drawnTexts);

export interface FakeTv {
  readonly tv: Page;
  /** Sends the view and waits until it is drawn. */
  readonly show: (view: TvView) => Promise<void>;
  /** Closes the connection; the fake server never answers again. */
  readonly lose: () => Promise<void>;
}

/** A TV with a fake server behind it, which starts with this message. */
export async function openFakeTv(browser: Browser, first: ServerToTvMessage): Promise<FakeTv> {
  let socket: WebSocketRoute | undefined;
  const send = (msg: ServerToTvMessage): void => socket?.send(JSON.stringify(msg));
  const tv = await openTvPage(browser, {}, async (page) => {
    await recordTexts(page);
    await page.routeWebSocket(/\/ws/, async (route) => {
      if (socket !== undefined) return new Promise(() => {});
      socket = route;
      send(first);
    });
  });
  const show = async (view: TvView): Promise<void> => {
    send({ v: PROTOCOL_VERSION, t: 'tvView', ...view });
    await expect(tv.getByTestId(SCENE_MARKS[view.scene])).toBeAttached();
    await drawn(tv);
  };
  const lose = async (): Promise<void> => {
    await socket?.close();
  };
  return { tv, show, lose };
}

const SCENE_MARKS = { room: 'tv-room', roomDone: 'tv-done-title', map: 'tv-map-title' } as const;

/** Six players with these names, all ready with their elves, or without one. */
export const lobbyWith = (names: readonly string[], withElves = true): ServerToTvMessage => ({
  ...{ v: PROTOCOL_VERSION, t: 'lobbyInfo', joinUrl: 'http://192.168.178.120:3000/phone/?room=X' },
  ...{ room: 'ŻÓŚĆ', hostId: 'p0', canStart: withElves, level: 'normal' },
  players: names.map((name, i) => ({
    ...{ id: `p${i}`, name, ready: withElves, connected: true },
    elf: withElves ? (ELF_IDS[i] ?? null) : null,
  })),
});
