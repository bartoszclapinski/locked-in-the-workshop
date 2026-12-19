import { describe, expect, it } from 'vitest';
import { readRoomList } from '../src/shared/rooms/adventure';
import data from './adventure.json';

describe('content/adventure.json', () => {
  it('has the rooms that exist, in the order of play', () => {
    expect(readRoomList(data)).toEqual(['packing-room-v1']);
  });
});
