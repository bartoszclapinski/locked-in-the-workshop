import { describe, expect, it } from 'vitest';
import { parseRoomCodes } from '../src/shared/lobby/roomCode';
import data from './room-codes.json';

describe('content/room-codes.json', () => {
  it('is a valid list of the 12 words', () => {
    expect(parseRoomCodes(data)).toEqual([
      'MRÓZ',
      'ZIMA',
      'ELFY',
      'SZAL',
      'KULA',
      'PIEC',
      'MIÓD',
      'SOWA',
      'ŻUBR',
      'LODY',
      'IGŁA',
      'BUTY',
    ]);
  });
});
