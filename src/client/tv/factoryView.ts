import type { TvMapView } from '../../shared/game/tvMap';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { strings } from './strings';

export type RoomState = 'finished' | 'next' | 'later';

/** Everything on the map that changes; drawn by Phaser and mirrored into the DOM. */
export interface FactoryView {
  readonly scene: 'map';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  /** The request to turn on the sound, or the note after M; usually empty. */
  readonly soundLine: string;
  readonly title: string;
  /** Which room is the next one. */
  readonly sentence: string;
  /** From the lowest one; rooms in the order of play. */
  readonly floors: readonly {
    readonly name: string;
    readonly rooms: readonly { readonly name: string; readonly state: RoomState }[];
  }[];
  /** The next room, counted from 0 through all floors. */
  readonly next: number;
  readonly elves: TvMapView['players'];
}

export function factoryView(
  map: TvMapView,
  language: Language,
  status: string,
  soundLine: string,
): FactoryView {
  const { next } = map;
  const t = strings[language];
  let count = 0;
  const floors = map.floors.map(({ name, rooms }) => ({
    name: localize(name, language),
    rooms: rooms.map((room) => ({ name: localize(room, language), state: stateOf(count++, next) })),
  }));
  const nextName = floors.flatMap(({ rooms }) => rooms)[next]?.name ?? '';
  return {
    ...{ scene: 'map', language, status, soundLine, title: t.factory, sentence: t.nextRoomIs(nextName) },
    ...{ floors, next, elves: map.players },
  };
}

function stateOf(room: number, next: number): RoomState {
  if (room === next) return 'next';
  return room < next ? 'finished' : 'later';
}

/** Whether everything but the elves looks the same. The views are built in a fixed order, so equal texts are equal views. */
export function sameFactory(a: FactoryView, b: FactoryView): boolean {
  return JSON.stringify({ ...a, elves: [] }) === JSON.stringify({ ...b, elves: [] });
}
