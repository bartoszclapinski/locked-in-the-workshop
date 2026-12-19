import { neighbour, type Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { firstMet } from '../rooms/conditions';
import { objectInReach, objectToInspect, roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { Effect } from '../rooms/rules';
import { finderOf } from './finder';
import { isFree } from './floor';
import { withCloseUp, withoutCloseUp, type GameState, type Toast } from './gameState';
import { openCloseUp } from './openCloseUp';
import { pushObject } from './push';

/** What a player can do in the room. No action says which object it concerns: it is the one next to the elf. */
export type GameAction =
  | { t: 'move'; dir: Direction }
  | { t: 'action' }
  /** The Magnifier. */
  | { t: 'inspect' }
  | { t: 'closePanel' }
  /** A code for the keypad in the open close-up. */
  | { t: 'keypad'; digits: string };

export type GameResult =
  /** The same state object when nothing changed. */
  { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };

/** What a rule needs besides the game. */
interface Surroundings {
  readonly lobby: LobbyState;
  readonly room: Room;
  readonly now: number;
}

interface Actor {
  readonly id: PlayerId;
  readonly elf: ElfId;
  readonly tile: Tile;
}

/**
 * `game` is `null` before Start, `id` is `undefined` for a phone that has not joined, `now` is the time of the same
 * clock as `startedAt`. In a completed room nothing changes, and a late request is no error.
 */
export function reduceGame(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  action: GameAction,
  room: Room,
  now: number,
): GameResult {
  const player = lobby.players.find((other) => other.id === id);
  if (game !== null && game.completed !== null && player !== undefined) return { ok: true, state: game };
  const elf = player?.elf ?? null;
  const tile = elf === null ? undefined : game?.tiles[elf];
  if (game === null || player === undefined || elf === null || tile === undefined) {
    return { ok: false, code: 'notAllowed' };
  }
  return { ok: true, state: play(game, { id: player.id, elf, tile }, action, { lobby, room, now }) };
}

function play(game: GameState, actor: Actor, action: GameAction, around: Surroundings): GameState {
  const { room } = around;
  switch (action.t) {
    case 'move':
      return step(game, actor, action.dir, room);
    case 'action':
      return use(game, actor, around);
    case 'inspect':
      return inspect(game, actor, room);
    case 'closePanel':
      return withoutCloseUp(game, actor.id);
    case 'keypad':
      return typeCode(game, actor, action.digits, room);
  }
}

/** A step away closes the close-up; a blocked way changes nothing. */
function step(game: GameState, { id, elf, tile }: Actor, dir: Direction, room: Room): GameState {
  const target = neighbour(tile, dir);
  if (!isFree(game.tiles, roomNow(room, game), target)) return game;
  return withoutCloseUp({ ...game, tiles: { ...game.tiles, [elf]: target } }, id);
}

/** A second quick press, sent before the answer to the first one, leaves the close-up open. */
function inspect(game: GameState, { id, tile }: Actor, room: Room): GameState {
  if (game.inspecting[id] !== undefined) return game;
  const object = objectToInspect(roomNow(room, game).objects, tile);
  if (object === null) return withToast(game, id, 'moveCloser');
  return withCloseUp(game, id, object.id);
}

/** Without an open keypad nothing happens, e.g. when somebody else has just opened the safe. */
function typeCode(game: GameState, { id, elf }: Actor, digits: string, room: Room): GameState {
  const keypad = openCloseUp(game, { id, elf }, roomNow(room, game).objects)?.closeUp.keypad ?? null;
  if (keypad === null) return game;
  if (digits !== keypad.code) {
    return { ...game, wrongCodes: { ...game.wrongCodes, [id]: (game.wrongCodes[id] ?? 0) + 1 } };
  }
  return withToast(withFlag(game, keypad.flag), id, keypad.message);
}

/** Applies the first rule that fits of the first object in reach; it does not go on to the next object. */
function use(game: GameState, { id, elf, tile }: Actor, { lobby, room, now }: Surroundings): GameState {
  const { objects } = roomNow(room, game);
  const object = objectInReach(objects, tile);
  const rule = object && firstMet(object.rules, finderOf(game, elf));
  if (!rule) {
    return withToast(game, id, objectToInspect(objects, tile) === null ? 'nothingHere' : 'tryMagnifier');
  }
  let state = game;
  for (const effect of rule.effects) {
    if (effect.type === 'completeRoom') return complete(state, effect.title, now);
    if (effect.type === 'push') {
      const pushed = pushObject(state, tile, object.id, lobby, room);
      // A blocked push ends the rule.
      if (pushed === null) return withToast(state, id, effect.blockedText);
      state = pushed;
    } else {
      state = applyEffect(state, id, object.id, effect);
    }
  }
  return state;
}

/** The end for everybody. Nothing private stays open. */
function complete(game: GameState, title: LocalizedText, now: number): GameState {
  const completed = { durationMs: now - game.startedAt, title, walkingSince: null };
  return { ...game, toasts: {}, inspecting: {}, completed };
}

type SimpleEffect = Exclude<Effect, { type: 'push' | 'completeRoom' }>;

function applyEffect(game: GameState, id: PlayerId, objectId: string, effect: SimpleEffect): GameState {
  switch (effect.type) {
    case 'message':
      return withToast(game, id, effect.text);
    case 'setFlag':
      return withFlag(game, effect.flag);
    case 'showCloseUp':
      return game.inspecting[id] === objectId ? game : withCloseUp(game, id, objectId);
  }
}

function withFlag(game: GameState, flag: string): GameState {
  return game.flags.includes(flag) ? game : { ...game, flags: [...game.flags, flag] };
}

function withToast(game: GameState, id: PlayerId, text: Toast['text']): GameState {
  const number = (game.toasts[id]?.number ?? 0) + 1;
  return { ...game, toasts: { ...game.toasts, [id]: { number, text } } };
}
