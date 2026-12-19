import { neighbour, type Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { firstMet } from '../rooms/conditions';
import { objectInReach, objectToInspect, roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { Effect } from '../rooms/rules';
import { finderOf } from './finder';
import { isFree } from './floor';
import { withoutCloseUp, type GameState, type Toast } from './gameState';
import { pushObject } from './push';

/** What a player can do in the room. No action says which object it concerns: it is the one next to the elf. */
export type GameAction =
  | { t: 'move'; dir: Direction }
  | { t: 'action' }
  /** The Magnifier. */
  | { t: 'inspect' }
  | { t: 'closePanel' };

export type GameResult =
  /** The same state object when nothing changed. */
  { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };

interface Actor {
  readonly id: PlayerId;
  readonly elf: ElfId;
  readonly tile: Tile;
}

/** `game` is `null` before Start, `id` is `undefined` for a phone that has not joined. */
export function reduceGame(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  action: GameAction,
  room: Room,
): GameResult {
  const player = lobby.players.find((other) => other.id === id);
  const elf = player?.elf ?? null;
  const tile = elf === null ? undefined : game?.tiles[elf];
  if (game === null || player === undefined || elf === null || tile === undefined) {
    return { ok: false, code: 'notAllowed' };
  }
  return { ok: true, state: play(game, { id: player.id, elf, tile }, action, lobby, room) };
}

function play(game: GameState, actor: Actor, action: GameAction, lobby: LobbyState, room: Room): GameState {
  switch (action.t) {
    case 'move':
      return step(game, actor, action.dir, room);
    case 'action':
      return use(game, actor, lobby, room);
    case 'inspect':
      return inspect(game, actor, room);
    case 'closePanel':
      return withoutCloseUp(game, actor.id);
  }
}

/** A step away closes the close-up; a blocked way changes nothing. */
function step(game: GameState, { id, elf, tile }: Actor, dir: Direction, room: Room): GameState {
  const target = neighbour(tile, dir);
  if (!isFree(game.tiles, roomNow(room, game.movedTiles), target)) return game;
  return withoutCloseUp({ ...game, tiles: { ...game.tiles, [elf]: target } }, id);
}

/** A second quick press, sent before the answer to the first one, leaves the close-up open. */
function inspect(game: GameState, { id, tile }: Actor, room: Room): GameState {
  if (game.inspecting[id] !== undefined) return game;
  const object = objectToInspect(roomNow(room, game.movedTiles).objects, tile);
  if (object === null) return withToast(game, id, 'moveCloser');
  return { ...game, inspecting: { ...game.inspecting, [id]: object.id } };
}

/** Applies the first rule that fits of the first object in reach; it does not go on to the next object. */
function use(game: GameState, { id, elf, tile }: Actor, lobby: LobbyState, room: Room): GameState {
  const { objects } = roomNow(room, game.movedTiles);
  const object = objectInReach(objects, tile);
  const rule = object && firstMet(object.rules, finderOf(game, elf));
  if (!rule) {
    return withToast(game, id, objectToInspect(objects, tile) === null ? 'nothingHere' : 'tryMagnifier');
  }
  let state = game;
  for (const effect of rule.effects) {
    if (effect.type === 'push') {
      const pushed = pushObject(state, tile, object.id, lobby, room);
      // A blocked push ends the rule.
      if (pushed === null) return withToast(state, id, effect.blockedText);
      state = pushed;
    } else {
      state = applyEffect(state, id, effect);
    }
  }
  return state;
}

function applyEffect(game: GameState, id: PlayerId, effect: Exclude<Effect, { type: 'push' }>): GameState {
  switch (effect.type) {
    case 'message':
      return withToast(game, id, effect.text);
    case 'setFlag':
      return game.flags.includes(effect.flag) ? game : { ...game, flags: [...game.flags, effect.flag] };
  }
}

function withToast(game: GameState, id: PlayerId, text: Toast['text']): GameState {
  const number = (game.toasts[id]?.number ?? 0) + 1;
  return { ...game, toasts: { ...game.toasts, [id]: { number, text } } };
}
