import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import type { LobbyState } from '../lobby/lobby';
import { roomOf, type Adventure } from '../rooms/adventure';
import type { GameState } from './gameState';

/** The map of the factory, which the TV shows while everybody walks to the next room. */
export interface TvMapView {
  readonly scene: 'map';
  /** From the lowest one; the names of the rooms in the order of play. */
  readonly floors: readonly { readonly name: LocalizedText; readonly rooms: readonly LocalizedText[] }[];
  /** The next room, counted from 0 through all floors. All before it are finished; the elves come from the last of them. */
  readonly next: number;
  /** In joining order. */
  readonly players: readonly { readonly elf: ElfId; readonly connected: boolean }[];
}

/** Picks the names one by one, so that nothing else of the later rooms gets to the TV, not even their ids. */
export function viewForMap(game: GameState, lobby: LobbyState, adventure: Adventure): TvMapView {
  return {
    scene: 'map',
    floors: adventure.floors.map(({ name, rooms }) => ({ name, rooms: rooms.map((room) => room.name) })),
    next: adventure.rooms.indexOf(roomOf(adventure, game.roomId)) + 1,
    players: lobby.players.flatMap(({ elf, absentSince }) =>
      elf === null ? [] : [{ elf, connected: absentSince === null }],
    ),
  };
}
