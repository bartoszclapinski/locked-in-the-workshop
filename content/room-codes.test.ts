import { describe, expect, it } from 'vitest';
import { normalizeRoomCode, parseRoomCodes } from '../src/shared/lobby/roomCode';
import data from './room-codes.json';

describe('content/room-codes.json', () => {
  it('is a valid list of the 12 words', () => {
    expect(parseRoomCodes(data)).toEqual([
      'MAPA',
      'ZIMA',
      'ELFY',
      'SZAL',
      'KULA',
      'PIEC',
      'NUTA',
      'SOWA',
      'LAMA',
      'LODY',
      'KOTY',
      'BUTY',
    ]);
  });

  it('has only letters of every keyboard, because guests from abroad type the code, too', () => {
    expect(data.map(normalizeRoomCode)).toEqual(data);
  });
});
