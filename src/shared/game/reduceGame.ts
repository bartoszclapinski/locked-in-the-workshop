import { neighbour, type Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { objectToInspect, roomNow, type PlacedObject } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { Effect, Rule } from '../rooms/rules';
import { withFlag, withoutFlag, withToast } from './changes';
import { deedAt } from './deeds';
import { isDoubleTap, withLastAction } from './doubleTap';
import { isFree } from './floor';
import { withCloseUp, withoutCloseUp, withoutLastAction, type GameState } from './gameState';
import { withItemMoved } from './items';
import { isInLight } from './light';
import { openCloseUp } from './openCloseUp';
import { settlePlates } from './plates';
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
  const state = play(game, { id: player.id, elf, tile }, action, { lobby, room, now });
  return { ok: true, state: settlePlates(state, lobby, room, now) };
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

/** A step away closes the close-up, and the next Action is meant for another place; a blocked way changes nothing. */
function step(game: GameState, { id, elf, tile }: Actor, dir: Direction, room: Room): GameState {
  const target = neighbour(tile, dir);
  if (!isFree(game.tiles, roomNow(room, game), target)) return game;
  const walked = { ...game, tiles: { ...game.tiles, [elf]: target } };
  return withoutLastAction(withoutCloseUp(walked, id), id);
}

/**
 * A second quick press, sent before the answer to the first one, leaves the close-up open. So does one in the dark, when
 * the lantern has gone away from the reader.
 */
function inspect(game: GameState, { id, tile }: Actor, room: Room): GameState {
  if (game.inspecting[id] !== undefined) return game;
  if (!isInLight(game, room, tile)) return withToast(game, id, 'tooDark');
  const object = objectToInspect(roomNow(room, game).objects, tile);
  if (object === null) return withToast(game, id, 'moveCloser');
  return withCloseUp(game, id, object.id);
}

/** Without an open keypad nothing happens, e.g. when somebody else has just opened the safe. */
function typeCode(game: GameState, { id, elf }: Actor, digits: string, room: Room): GameState {
  const keypad = openCloseUp(game, { id, elf }, roomNow(room, game).objects)?.closeUp.keypad ?? null;
  if (keypad === null) return game;
  if (digits !== keypad.code) {
    const wrongCodes = { ...game.wrongCodes, [id]: (game.wrongCodes[id] ?? 0) + 1 };
    return { ...game, wrongCodes, mistakes: game.mistakes + 1 };
  }
  return withToast(withFlag(game, keypad.flag), id, keypad.message);
}

/** The second tap of a double tap does nothing, whatever the first one did, and does not start the time again. */
function use(game: GameState, actor: Actor, around: Surroundings): GameState {
  if (isDoubleTap(game, actor.id, around.now)) return game;
  return withLastAction(carryOut(game, actor, around), actor.id, around.now);
}

/** Does what `deedAt` says. */
function carryOut(game: GameState, actor: Actor, around: Surroundings): GameState {
  const { id, elf, tile } = actor;
  const { room } = around;
  const deed = deedAt(game, room, elf, tile);
  switch (deed.does) {
    case 'pickUp':
      return withItemMoved(game, deed.item, { elf });
    case 'putDown':
      return withItemMoved(game, deed.item, { tile });
    case 'putIn': {
      const { item, objectId: object, nth, place } = deed;
      const state = withItemMoved(game, item, { object, nth });
      return deed.completes
        ? withToast(withFlag(state, place.flag), id, place.message)
        : withToast(state, id, 'itFits');
    }
    case 'refuse':
      return withToast(game, id, deed.place.wrongMessage);
    case 'tooEarly':
      return withToast(game, id, deed.message);
    case 'cannotLieHere':
      return withToast(game, id, 'cannotLieHere');
    case 'tooDark':
      return withToast(game, id, 'tooDark');
    case 'use':
      return applyRule(game, actor, deed, around);
    case 'nothing': {
      const canLook = objectToInspect(roomNow(room, game).objects, tile) !== null;
      return withToast(game, id, canLook ? 'tryMagnifier' : 'nothingHere');
    }
  }
}

function applyRule(
  game: GameState,
  { id, tile }: Actor,
  { object, rule }: { readonly object: PlacedObject; readonly rule: Rule },
  { lobby, room, now }: Surroundings,
): GameState {
  let state = game;
  for (const effect of rule.effects) {
    if (effect.type === 'completeRoom') return complete(state, effect, now);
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
function complete(
  game: GameState,
  { title, ending }: Extract<Effect, { type: 'completeRoom' }>,
  now: number,
): GameState {
  const completed = {
    ...{ durationMs: now - game.startedAt, title, walkingSince: null },
    ...(ending === undefined ? {} : { ending }),
  };
  return { ...game, toasts: {}, inspecting: {}, completed };
}

type SimpleEffect = Exclude<Effect, { type: 'push' | 'completeRoom' }>;

function applyEffect(game: GameState, id: PlayerId, objectId: string, effect: SimpleEffect): GameState {
  switch (effect.type) {
    case 'message':
      return withToast(game, id, effect.text);
    case 'setFlag':
      return withFlag(game, effect.flag);
    case 'clearFlag':
      return withoutFlag(game, effect.flag);
    case 'showCloseUp':
      return game.inspecting[id] === objectId ? game : withCloseUp(game, id, objectId);
    case 'mistake':
      return { ...game, mistakes: game.mistakes + 1 };
  }
}
