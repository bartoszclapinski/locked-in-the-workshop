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

/**
 * Brings the plates up to date: who has stepped on and off, what has gone out, how many seconds are left and which group
 * is done. It must see the game after every change of `tiles`, and regularly, because time passes without any request.
 * The same object when nothing changed.
 */
export function settlePlates(game: GameState, lobby: LobbyState, room: Room, now: number): GameState {
  if (game.completed !== null) return game;
  return room.plates.reduce((state, group) => settleGroup(state, lobby, group, now), game);
}

function settleGroup(game: GameState, lobby: LobbyState, group: PlateGroup, now: number): GameState {
  if (isDone(game, group)) return withPlates(game, group.id, null);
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

function isDone({ flags }: GameState, { flag }: PlateGroup): boolean {
  return flags.includes(flag);
}

/** As many first plates as the elves on the floor need. */
function shiningTiles({ tiles }: GameState, group: PlateGroup): Tile[] {
  return group.tiles.slice(0, neededPlates(group, Object.keys(tiles).length));
}

function stepsNow(
  { tiles, plates }: GameState,
  shining: readonly Tile[],
  { id, way }: PlateGroup,
  now: number,
): PlateStep[] {
  const isHeld = 'holdSeconds' in way;
  const before = plates[id];
  // With another number of plates the time of a hold starts again.
  const known = isHeld && before?.steps.length !== shining.length ? [] : (before?.steps ?? []);
  const elves = Object.values(tiles);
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
  const before = game.plates[id];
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
