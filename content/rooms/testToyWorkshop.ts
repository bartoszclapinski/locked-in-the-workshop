import type { ToySign } from '../../src/shared/rooms/objects';

// For the tests of the Toy Workshop: players who only know what their phones and the TV have shown them.

export type Melody = readonly ToySign[];
const TOYS: Melody = ['drum', 'duck', 'train', 'bear'];

/** Every melody of this length in which no toy plays twice in a row. */
export function melodiesOf(length: number): Melody[] {
  let all: Melody[] = [[]];
  for (let i = 0; i < length; i++) {
    all = all.flatMap((notes) => TOYS.filter((toy) => toy !== notes.at(-1)).map((toy) => [...notes, toy]));
  }
  return all;
}

type Allows = (melody: Melody) => boolean;
/** The notes are counted from 1, as in the texts. */
const plays =
  (notes: Readonly<Record<number, ToySign>>): Allows =>
  (melody) =>
    Object.entries(notes).every(([place, toy]) => melody[Number(place) - 1] === toy);
const same =
  (a: number, b: number): Allows =>
  (melody) =>
    melody[a - 1] === melody[b - 1];

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Allows>> = {
  '„Pierwszy gra miś. / Czwarty gra pociąg.”': plays({ 1: 'bear', 4: 'train' }),
  '„Pierwsza gra kaczka. / Czwarty gra pociąg.”': plays({ 1: 'duck', 4: 'train' }),
  '„Pierwszy gra pociąg, czwarta kaczka. / Siódmy dźwięk jest taki jak trzeci.”': (melody) =>
    plays({ 1: 'train', 4: 'duck' })(melody) && same(7, 3)(melody),
  'Zegar nuci: / „Drugi gra bęben.”': plays({ 2: 'drum' }),
  'Zegar nuci: / „Drugi gra miś, piąta kaczka.”': plays({ 2: 'bear', 5: 'duck' }),
  'Zegar nuci: / „Drugi i piąty dźwięk gra zabawka, która potrzebuje pałeczek.”': plays({
    2: 'drum',
    5: 'drum',
  }),
  'Świecą nuty: / „Trzecia gra kaczka.”': plays({ 3: 'duck' }),
  'Świecą nuty: / „Trzeci gra bęben, szósty miś.”': plays({ 3: 'drum', 6: 'bear' }),
  '„Próba o 9. / Trzeci gra miś. / Szósty dźwięk jest taki jak pierwszy.”': (melody) =>
    plays({ 3: 'bear' })(melody) && same(6, 1)(melody),
};
