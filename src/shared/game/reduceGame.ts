import { neighbour, type Direction } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { firstMet } from '../rooms/conditions';
import { objectInReach, objectToInspect } from '../rooms/objects';
import type { Room } from '../rooms/room';
import type { Effect } from '../rooms/rules';
import { isFree } from './floor';
import type { GameState, Toast } from './gameState';

/** What a player can do in the room. `action` does not say which object it concerns. */
export type GameAction = { t: 'move'; dir: Direction } | { t: 'action' };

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
  const actor = { id: player.id, elf, tile };
  const state = action.t === 'move' ? step(game, actor, action.dir, room) : use(game, actor, room);
  return { ok: true, state };
}

function step(game: GameState, { elf, tile }: Actor, dir: Direction, room: Room): GameState {
  const target = neighbour(tile, dir);
  return isFree(game.tiles, room, target) ? { ...game, tiles: { ...game.tiles, [elf]: target } } : game;
}

/** Applies the first rule that fits of the first object in reach; it does not go on to the next object. */
function use(game: GameState, { id, elf, tile }: Actor, room: Room): GameState {
  const rules = objectInReach(room.objects, tile)?.rules ?? [];
  const rule = firstMet(rules, { elf, flags: game.flags });
  if (rule === null) {
    return withToast(game, id, objectToInspect(room.objects, tile) === null ? 'nothingHere' : 'tryMagnifier');
  }
  return rule.effects.reduce((state, effect) => applyEffect(state, id, effect), game);
}

function applyEffect(game: GameState, id: PlayerId, effect: Effect): GameState {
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
