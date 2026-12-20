import type { Tile } from '../grid/tile';
import type { LobbyState } from '../lobby/lobby';
import { hasTile } from '../rooms/objects';
import { neededPlates, type PlateGroup } from '../rooms/plates';
import type { Room } from '../rooms/room';
import { withFlag, withToast } from './changes';
import type { GameState } from './gameState';

/** "Same time": how long a plate that was stepped on waits for the others. */
export const SAME_TIME_MS = 1000;

/** Since when the plate counts, on the clock of the server; `out` = too long; `null` = nobody is on it. */
type PlateStep = number | 'out' | null;

/** A group that is not done and has an elf on at least one shining plate. */
export interface PlatesInUse {
  /** Of every plate that shines now. */
  readonly steps: readonly PlateStep[];
  /** Whole seconds, rounded up, while all plates of a held group are occupied. */
  readonly secondsLeft: number | null;
}

export const PLATE_STATES = ['shining', 'occupied', 'out', 'dark', 'done'] as const;
/** `shining` waits for an elf, `out` was stepped on too early, `dark` is not needed now or waits. */
export type PlateState = (typeof PLATE_STATES)[number];

/** A plate that has gone out is needed, but it does not count as occupied. */
interface PlateCount {
  readonly occupied: number;
  /** How many shine now, with those that have gone out. */
  readonly needed: number;
}

export interface PlateProgress extends PlateCount {
  /** They must be stepped on together; otherwise they are held. */
  readonly sameTime: boolean;
  /** Only while all plates are held. */
  readonly secondsLeft: number | null;
}

/** The public part of a group; its id, flag and message stay on the server. */
export interface TvPlateGroup {
  /** In the order of the room file. */
  readonly plates: readonly { readonly tile: Tile; readonly state: PlateState }[];
  /** While an elf is on a shining plate and the group is not done. */
  readonly progress: PlateProgress | null;
}

/** The shining plate under the elf of this player. */
export interface PlateView extends PlateCount {
  /** The player was too early and must step on it again. */
  readonly goneOut: boolean;
}

/**
 * Brings the plates up to date: who has stepped on and off, what has gone out, how many seconds are left and which group
 * is done. It must see the game after every change of `tiles`, and regularly, because time passes without any request.
 * The same object when nothing changed.
 */
export function settlePlates(game: GameState, lobby: LobbyState, room: Room, now: number): GameState {
  if (game.completed !== null) return game;
  const settled = room.plates.reduce((state, group) => settleGroup(state, lobby, group, now), game);
  // A group that is done now can be what an earlier one in the file waits for. Plates never clear a flag, so this ends.
  return settled.flags === game.flags ? settled : settlePlates(settled, lobby, room, now);
}

function settleGroup(game: GameState, lobby: LobbyState, group: PlateGroup, now: number): GameState {
  if (isDone(game, group) || isWaiting(game, group)) return withPlates(game, group.id, null);
  const shining = shiningTiles(game, group);
  const steps = stepsNow(game, shining, group, now);
  if (steps.every((step) => step === null)) return withPlates(game, group.id, null);

  const left = msLeft(steps, group, now);
  if (left === null || left > 0) {
    const secondsLeft = left === null ? null : Math.ceil(left / 1000);
    return withPlates(game, group.id, { steps, secondsLeft });
  }
  const done = withFlag(withPlates(game, group.id, null), group.flag);
  return lobby.players.reduce((state, { id, elf }) => {
    const tile = elf === null ? undefined : game.tiles[elf];
    return tile !== undefined && hasTile(shining, tile) ? withToast(state, id, group.message) : state;
  }, done);
}

export function platesForTv(game: GameState, room: Room): TvPlateGroup[] {
  return room.plates.map((group) => {
    const inUse = isDone(game, group) ? undefined : inUseOf(game, group.id);
    return {
      plates: group.tiles.map((tile, i) => ({ tile, state: stateOf(game, group, i) })),
      progress:
        inUse === undefined || game.completed !== null
          ? null
          : { ...countOf(inUse), sameTime: 'sameTime' in group.way, secondsLeft: inUse.secondsLeft },
    };
  });
}

function stateOf(game: GameState, group: PlateGroup, i: number): PlateState {
  if (isDone(game, group)) return 'done';
  if (i >= shiningTiles(game, group).length) return 'dark';
  const step = inUseOf(game, group.id)?.steps[i] ?? null;
  if (step === null) return 'shining';
  return step === 'out' ? 'out' : 'occupied';
}

/** `null` = there is none, or it is dark or done. */
export function plateUnder(game: GameState, room: Room, tile: Tile): PlateView | null {
  const group = room.plates.find(({ tiles }) => hasTile(tiles, tile));
  if (group === undefined) return null;
  const inUse = inUseOf(game, group.id);
  if (inUse === undefined) return null;
  const i = shiningTiles(game, group).findIndex((shining) => hasTile([shining], tile));
  return i === -1 ? null : { ...countOf(inUse), goneOut: inUse.steps[i] === 'out' };
}

/** Only an own key, because an id may also be a name that every object has, e.g. `constructor`. */
function inUseOf({ plates }: GameState, id: string): PlatesInUse | undefined {
  return Object.hasOwn(plates, id) ? plates[id] : undefined;
}

function countOf({ steps }: PlatesInUse): PlateCount {
  return { occupied: steps.filter((step) => typeof step === 'number').length, needed: steps.length };
}

function isDone({ flags }: GameState, { flag }: PlateGroup): boolean {
  return flags.includes(flag);
}

/** The flag without which the group stays dark is not set yet. */
function isWaiting({ flags }: GameState, { shinesWhen }: PlateGroup): boolean {
  return shinesWhen !== undefined && !flags.includes(shinesWhen);
}

/** As many first plates as the elves on the floor need; none while the group waits. */
function shiningTiles(game: GameState, group: PlateGroup): Tile[] {
  if (isWaiting(game, group)) return [];
  return group.tiles.slice(0, neededPlates(group, Object.keys(game.tiles).length));
}

function stepsNow(
  game: GameState,
  shining: readonly Tile[],
  { id, way }: PlateGroup,
  now: number,
): PlateStep[] {
  const isHeld = 'holdSeconds' in way;
  const before = inUseOf(game, id);
  // With another number of plates the time of a hold starts again.
  const known = isHeld && before?.steps.length !== shining.length ? [] : (before?.steps ?? []);
  const elves = Object.values(game.tiles);
  return shining.map((tile, i) => {
    if (!hasTile(elves, tile)) return null;
    const since = known[i] ?? now;
    return !isHeld && since !== 'out' && now - since > SAME_TIME_MS ? 'out' : since;
  });
}

/** Until the group is done, when nobody moves; `null` = not all plates count now. */
function msLeft(steps: readonly PlateStep[], { way }: PlateGroup, now: number): number | null {
  const times = steps.filter((step) => typeof step === 'number');
  if (times.length < steps.length) return null;
  if (!('holdSeconds' in way)) return 0;
  // In this order, because with fractions `latest + time - latest` can be a bit more than `time`.
  return way.holdSeconds * 1000 - (now - Math.max(...times));
}

/** `null` = nobody is on a shining plate, or the group is done. The same object when nothing changed. */
function withPlates(game: GameState, id: string, next: PlatesInUse | null): GameState {
  const before = inUseOf(game, id);
  if (next === null) {
    if (before === undefined) return game;
    return {
      ...game,
      plates: Object.fromEntries(Object.entries(game.plates).filter(([other]) => other !== id)),
    };
  }
  return before !== undefined && samePlatesInUse(before, next)
    ? game
    : { ...game, plates: { ...game.plates, [id]: next } };
}

function samePlatesInUse(a: PlatesInUse, b: PlatesInUse): boolean {
  return (
    a.secondsLeft === b.secondsLeft &&
    a.steps.length === b.steps.length &&
    a.steps.every((step, i) => step === b.steps[i])
  );
}
