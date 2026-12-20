import type { TvMapView } from '../../shared/game/tvMap';
import { ELF_IDS } from '../../shared/lobby/elves';

// Maps for the tests of the factory on the TV.

const name = (pl: string, en: string) => ({ pl, en });

/** The ten rooms of GDD section 10, in their order. */
const ROOMS = [
  name('Pakowalnia', 'Packing Room'),
  name('Magazyn paczek', 'Parcel Warehouse'),
  name('Stajnia reniferów', 'Reindeer Stable'),
  name('Kotłownia', 'Boiler Room'),
  name('Sortownia listów', 'Letter Sorting Room'),
  name('Warsztat zabawek', 'Toy Workshop'),
  name('Piernikowa kuchnia', 'Gingerbread Kitchen'),
  name('Biblioteka run', 'Rune Library'),
  name('Wieża zegarowa', 'Clock Tower'),
  name('Sypialnia Mikołaja', "Santa's Bedroom"),
];
const FLOORS = [
  name('Parter', 'Ground floor'),
  name('Pierwsze piętro', 'First floor'),
  name('Drugie piętro', 'Second floor'),
  name('Strych', 'Attic'),
];
/** How many rooms the floors of the GDD have. */
export const GDD_FLOORS = [3, 3, 3, 1];

/** A map with this many rooms on its floors, from the lowest one. */
export function mapOf(roomCounts: readonly number[], next = 1, elves = 6): TvMapView {
  const names = ROOMS.concat(ROOMS).values();
  return {
    scene: 'map',
    floors: roomCounts.map((count, f) => ({
      name: FLOORS[f] ?? name('Piętro', 'Floor'),
      rooms: Array.from({ length: count }, () => names.next().value ?? name('Pokój', 'Room')),
    })),
    next,
    players: ELF_IDS.slice(0, elves).map((elf) => ({ elf, connected: true })),
  };
}

/** Measured in Chromium at 24 px: rooms and the title in Fredoka 600, floors in Rubik 400. */
const WIDTHS = new Map(
  Object.entries({
    ...{ Pakowalnia: 122.9, 'Magazyn paczek': 181.3, 'Stajnia reniferów': 184.3, Kotłownia: 109.5 },
    ...{ 'Sortownia listów': 180.1, 'Warsztat zabawek': 202.7, 'Piernikowa kuchnia': 205.7 },
    ...{ 'Biblioteka run': 150.7, 'Wieża zegarowa': 178.9, 'Sypialnia Mikołaja': 196.3 },
    ...{ 'Packing Room': 150.6, 'Parcel Warehouse': 195.8, 'Reindeer Stable': 171.3, 'Boiler Room': 130.3 },
    ...{ 'Letter Sorting Room': 217.1, 'Toy Workshop': 152.2, 'Gingerbread Kitchen': 221.9 },
    ...{ 'Rune Library': 139.1, 'Clock Tower': 132.1, "Santa's Bedroom": 180.7 },
    ...{ 'Fabryka Mikołaja': 186.2, "Santa's Factory": 168.3 },
    ...{ 'Następny pokój: ': 176.8, 'Next room: ': 124.2 },
    ...{ Parter: 69.5, 'Pierwsze piętro': 171.9, 'Drugie piętro': 145.1, Strych: 74.1 },
    ...{ 'Ground floor': 139.2, 'First floor': 107.5, 'Second floor': 141.2, Attic: 53.3 },
  }),
);

/** Wider than every measured letter on average, for texts that are not in the table. */
const WIDE_LETTER = 14;

export function measured(text: string, size: number): number {
  const start = ['Następny pokój: ', 'Next room: '].find((one) => text.startsWith(one)) ?? '';
  const rest = text.slice(start.length);
  const at24 = (WIDTHS.get(start) ?? 0) + (WIDTHS.get(rest) ?? rest.length * WIDE_LETTER);
  return (at24 * size) / 24;
}
