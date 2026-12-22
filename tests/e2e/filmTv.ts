import { expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv } from '../../src/shared/game/tvView';
import { PROTOCOL_VERSION, type ServerToTvMessage } from '../../src/shared/protocol';
import { drawn, openTvPage } from './pages';

// The TV at the end of the story, with a fake server behind it and a clock that the test can move.

type Views = Record<'room' | 'end', ServerToTvMessage>;

/** Santa's Bedroom with 4 players just before the last Action, and after it: 5 minutes there, 40 before. */
function lastViews(): Views {
  const room = loadRoom('santas-bedroom', ROOMS_DIR);
  const play = new Play(room, 4);
  play.now = 320_000;
  play.game = {
    ...play.game,
    ...{ flags: ['awake'], earlierSeconds: [1200, 1190] },
    tiles: { ...play.game.tiles, strongman: { x: 5, y: 5 } },
  };
  const message = (): ServerToTvMessage => ({
    ...{ v: PROTOCOL_VERSION, t: 'tvView' },
    ...viewForTv(play.game, play.lobby, room, TEST_ROOM_INFO),
  });
  const before = message();
  play.act('strongman', { t: 'action' });
  return { room: before, end: message() };
}

export const LAST_VIEWS = lastViews();

export class FilmTv {
  private socket: WebSocketRoute | undefined;
  private isLost = false;
  /** How many times the page has got a connection with a message. */
  connections = 0;
  /** When the film began, on the clock of the page. */
  private start = 0;
  tv!: Page;

  private constructor(private last: ServerToTvMessage) {}

  /** The page starts with this message, and gets the last one again after every reload or lost connection. */
  static async open(
    browser: Browser,
    first: ServerToTvMessage,
    window: Parameters<typeof openTvPage>[1] = {},
    prepare: (page: Page) => Promise<unknown> = async () => {},
  ): Promise<FilmTv> {
    const film = new FilmTv(first);
    film.tv = await openTvPage(browser, window, async (page) => {
      // Time goes on as usual, but the test can jump forward: nobody waits 26 seconds.
      await page.clock.install();
      await prepare(page);
      await page.routeWebSocket(/\/ws/, async (route) => {
        if (film.isLost) return route.close();
        film.socket = route;
        film.connections++;
        route.send(JSON.stringify(film.last));
      });
    });
    return film;
  }

  /** The last room is on the screen, and then it ends. */
  static async start(
    browser: Browser,
    window?: Parameters<typeof openTvPage>[1],
    prepare?: (page: Page) => Promise<unknown>,
  ): Promise<FilmTv> {
    const film = await FilmTv.open(browser, LAST_VIEWS.room, window, prepare);
    await expect(film.tv.getByTestId('tv-room')).toBeAttached();
    await film.playEnd();
    return film;
  }

  send(msg: ServerToTvMessage): void {
    this.last = msg;
    this.socket?.send(JSON.stringify(msg));
  }

  /** Fails when the film does not start within a second. */
  async playEnd(): Promise<void> {
    this.send(LAST_VIEWS.end);
    await expect(this.tv.getByTestId('tv-film')).toBeAttached({ timeout: 1000 });
    this.start = await this.now();
  }

  private now(): Promise<number> {
    return this.tv.evaluate(() => performance.now());
  }

  /** Jumps to this moment of the film, or a little after it, and waits until it is drawn. */
  async jumpTo(ms: number): Promise<void> {
    await this.tv.clock.fastForward(Math.max(0, Math.round(this.start + ms - (await this.now()))));
    await drawn(this.tv);
  }

  async lose(): Promise<void> {
    this.isLost = true;
    await this.socket?.close();
  }

  comeBack(): void {
    this.isLost = false;
  }

  async expectShot(shot: string): Promise<void> {
    await expect(this.tv.getByTestId('tv-film')).toHaveAttribute('data-shot', shot);
    await expect(this.tv.getByTestId('tv-done-heading')).toHaveCount(0);
  }
}
