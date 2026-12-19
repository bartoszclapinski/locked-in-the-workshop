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

/** Measured in Chromium with the font of the TV on Windows, at 24 px; names of rooms and the title are bold. */
const WIDTHS = new Map(
  Object.entries({
    ...{ Pakowalnia: 128, 'Magazyn paczek': 186.2, 'Stajnia reniferów': 192.1, Kotłownia: 115 },
    ...{ 'Sortownia listów': 189.6, 'Warsztat zabawek': 203.5, 'Piernikowa kuchnia': 220.1 },
    ...{ 'Biblioteka run': 159.3, 'Wieża zegarowa': 183.4, 'Sypialnia Mikołaja': 205.9 },
    ...{ 'Packing Room': 161.3, 'Parcel Warehouse': 200.2, 'Reindeer Stable': 176.2, 'Boiler Room': 139.3 },
    ...{ 'Letter Sorting Room': 230, 'Toy Workshop': 161.8, 'Gingerbread Kitchen': 232.7 },
    ...{ 'Rune Library': 144.2, 'Clock Tower': 136.2, "Santa's Bedroom": 190.2 },
    ...{ 'Fabryka Mikołaja': 193.7, "Santa's Factory": 169.7 },
    ...{ 'Następny pokój: ': 190.8, 'Next room: ': 135 },
    ...{ Parter: 62.3, 'Pierwsze piętro': 160.7, 'Drugie piętro': 140.9, Strych: 64.8 },
    ...{ 'Ground floor': 136.6, 'First floor': 100.6, 'Second floor': 134.6, Attic: 48.7 },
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
