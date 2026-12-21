import { describe, expect, it } from 'vitest';
import { readFloors } from '../src/shared/rooms/adventure';
import data from './adventure.json';

describe('content/adventure.json', () => {
  it('has the rooms that exist, in the order of play, on their floors', () => {
    expect(readFloors(data)).toEqual([
      {
        name: { pl: 'Parter', en: 'Ground floor' },
        rooms: [
          { id: 'packing-room-v1', name: { pl: 'Pakowalnia', en: 'Packing Room' } },
          { id: 'parcel-warehouse', name: { pl: 'Magazyn paczek', en: 'Parcel Warehouse' } },
          { id: 'reindeer-stable', name: { pl: 'Stajnia reniferów', en: 'Reindeer Stable' } },
        ],
      },
      {
        name: { pl: 'Pierwsze piętro', en: 'First floor' },
        rooms: [
          { id: 'boiler-room', name: { pl: 'Kotłownia', en: 'Boiler Room' } },
          { id: 'letter-sorting-room', name: { pl: 'Sortownia listów', en: 'Letter Sorting Room' } },
          { id: 'toy-workshop', name: { pl: 'Warsztat zabawek', en: 'Toy Workshop' } },
        ],
      },
      {
        name: { pl: 'Drugie piętro', en: 'Second floor' },
        rooms: [
          { id: 'gingerbread-kitchen', name: { pl: 'Piernikowa kuchnia', en: 'Gingerbread Kitchen' } },
          { id: 'rune-library', name: { pl: 'Biblioteka run', en: 'Rune Library' } },
          { id: 'clock-tower', name: { pl: 'Wieża zegarowa', en: 'Clock Tower' } },
        ],
      },
      {
        name: { pl: 'Strych', en: 'Attic' },
        rooms: [{ id: 'santas-bedroom', name: { pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" } }],
      },
    ]);
  });
});
