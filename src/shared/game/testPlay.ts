import { DIRECTIONS, neighbour, type Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, type LobbyState } from '../lobby/lobby';
import { roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { isFree } from './floor';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { DOUBLE_TAP_MS, isDoubleTap } from './doubleTap';
import { settlePlates } from './plates';
import { reduceGame, type GameAction } from './reduceGame';
import { nameOf } from './testFloor';

/** Every player has the id of their elf. */
function lobbyOf(elves: readonly ElfId[]): LobbyState {
  const players = elves.map((elf) => ({
    ...{ id: elf, name: elf, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

/** For tests: a game in which the players can only do what the phones can. */
export class Play {
  now = 0;
  lobby: LobbyState;
  game: GameState;

  /** A number = so many first elves of the GDD. The codes of the room come from the seed. */
  constructor(
    readonly room: Room,
    elves: number | readonly ElfId[],
    seed = 0,
  ) {
    this.lobby = lobbyOf(typeof elves === 'number' ? ELF_IDS.slice(0, elves) : elves);
    const game = gameAfterLobbyChange(null, this.lobby, room, 0, seed);
    if (game === null) throw new Error('the game has not started');
    this.game = game;
  }

  /** Throws for an Action that would be ignored as a double tap, so that no test presses for nothing. */
  act(elf: ElfId, action: GameAction): void {
    if (action.t === 'action' && isDoubleTap(this.game, elf, this.now)) {
      throw new Error(`the action of ${elf} is a double tap`);
    }
    this.take(elf, action);
  }

  /** The second tap of a double tap, right after the first one; throws when it would not be ignored. */
  tapAgain(elf: ElfId): void {
    if (!isDoubleTap(this.game, elf, this.now)) throw new Error(`no double tap of ${elf}`);
    this.take(elf, { t: 'action' });
  }

  private take(elf: ElfId, action: GameAction): void {
    const result = reduceGame(this.game, this.lobby, elf, action, this.room, this.now);
    if (!result.ok) throw new Error(`${action.t} of ${elf} refused`);
    this.game = result.state;
  }

  /** Action after the pause of a deliberate press: only what is missing to it since the last one that still counts. */
  press(elf: ElfId): void {
    const missing = (this.game.lastActionAt[elf] ?? -Infinity) + DOUBLE_TAP_MS - this.now;
    if (missing > 0) this.wait(missing);
    this.act(elf, { t: 'action' });
  }

  wait(ms: number): void {
    this.now += ms;
    this.game = settlePlates(this.game, this.lobby, this.room, this.now);
  }

  /** The connection of this player is lost, as the server sees it. */
  lose(elf: ElfId): void {
    this.setAbsentSince(elf, this.now);
  }

  /** This player is back, as the server sees it. */
  comeBack(elf: ElfId): void {
    this.setAbsentSince(elf, null);
  }

  private setAbsentSince(elf: ElfId, absentSince: number | null): void {
    const players = this.lobby.players.map((player) =>
      player.id === elf ? { ...player, absentSince } : player,
    );
    this.lobby = { ...this.lobby, players };
    const game = gameAfterLobbyChange(this.game, this.lobby, this.room, this.now, 0);
    if (game === null) throw new Error('the game is over');
    this.game = game;
  }

  /** The shortest way past the others to the nearest of the tiles; `null` = there is none. */
  wayTo(elf: ElfId, targets: readonly Tile[]): Direction[] | null {
    const from = this.game.tiles[elf];
    if (!from) throw new Error(`${elf} does not play`);
    const wanted = targets.map(nameOf);
    const now = roomNow(this.room, this.game);
    const ways = new Map<string, Direction[]>([[nameOf(from), []]]);
    const queue = [from];
    for (const tile of queue) {
      const way = ways.get(nameOf(tile)) ?? [];
      if (wanted.includes(nameOf(tile))) return way;
      for (const dir of DIRECTIONS) {
        const next = neighbour(tile, dir);
        if (ways.has(nameOf(next)) || !isFree(this.game.tiles, now, next)) continue;
        ways.set(nameOf(next), [...way, dir]);
        queue.push(next);
      }
    }
    return null;
  }

  /** Walks to the nearest of the tiles, but leaves out the last `without` steps and gives them back. */
  walk(elf: ElfId, to: Tile | readonly Tile[], without = 0): Direction[] {
    const targets = 'x' in to ? [to] : to;
    const way = this.wayTo(elf, targets);
    if (!way) throw new Error(`no way for ${elf} to ${targets.map(nameOf).join(' or ')}`);
    const steps = way.slice(0, way.length - without);
    for (const dir of steps) this.act(elf, { t: 'move', dir });
    return way.slice(steps.length);
  }
}

/** What a player did, and the game after it; without `by` something changed only because time passed. */
export interface PlayedStep {
  readonly by: { readonly elf: ElfId; readonly action: GameAction } | null;
  /** On the clock of the play. */
  readonly now: number;
  readonly game: GameState;
}

/** Remembers everything, so that the same game can be played on real phones. */
export class RecordedPlay extends Play {
  readonly steps: PlayedStep[] = [];

  override act(elf: ElfId, action: GameAction): void {
    super.act(elf, action);
    this.steps.push({ by: { elf, action }, now: this.now, game: this.game });
  }

  override wait(ms: number): void {
    const before = this.game.flags;
    super.wait(ms);
    if (this.game.flags !== before) this.steps.push({ by: null, now: this.now, game: this.game });
  }
}
