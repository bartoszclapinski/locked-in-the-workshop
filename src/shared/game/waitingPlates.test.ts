import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { parseRoom } from '../rooms/room';
import { plateUnder, platesForTv } from './plates';
import { Play } from './testPlay';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const [A, B, C] = [
  { x: 1, y: 1 },
  { x: 3, y: 1 },
  { x: 5, y: 1 },
] as const;
const [D, E] = [
  { x: 1, y: 3 },
  { x: 3, y: 3 },
] as const;
const two = { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 };

/** These wait for the clock. */
const bed = {
  ...{ id: 'bed', tiles: [A, B, C], needed: { 2: 2, 3: 2, 4: 3, 5: 3, 6: 3 }, shinesWhen: 'clockOn' },
  ...{ way: { holdSeconds: 3 } as object, flag: 'awake', message: both('Awake!') },
};
const sameTime = { ...bed, way: { sameTime: true } };
/** These shine from the beginning. */
const power = {
  ...{ id: 'power', tiles: [D, E], needed: two, way: { holdSeconds: 2 } },
  ...{ flag: 'powerOn', message: both('Power!') },
};
const afterPower = { ...bed, needed: two, shinesWhen: 'powerOn' };

/** From here the clock can be used. */
const AT_CLOCK = { x: 6, y: 5 };
const yard = (...plates: object[]) =>
  parseRoom('yard', {
    ...{ cols: 8, rows: 7, tileWidth: 96 },
    startTiles: Object.fromEntries(ELF_IDS.map((elf, i) => [elf, { x: i, y: 6 }])),
    objects: [
      {
        ...{ id: 'clock', look: 'table', tiles: [{ x: 7, y: 5 }], blocks: true, name: both('Clock') },
        closeUps: [
          {
            ...{ conditions: [], title: both('Clock'), lines: [{ text: both('Type 2 digits') }] },
            keypad: { code: '12', flag: 'clockOn', message: both('Rrring!') },
          },
        ],
      },
    ],
    plates,
  });

/** The elves walk to these tiles, one after the other, and no time passes. */
function playWith(plates: readonly object[], places: Partial<Record<ElfId, Tile>>): Play {
  const elves = Object.keys(places) as ElfId[];
  const play = new Play(yard(...plates), elves);
  for (const elf of elves) play.walk(elf, places[elf] ?? AT_CLOCK);
  return play;
}

function windUp(play: Play, elf: ElfId = 'tiny'): void {
  play.act(elf, { t: 'inspect' });
  play.act(elf, { t: 'keypad', digits: '12' });
}

const states = ({ game, room }: Play, group = 0): string[] | undefined =>
  platesForTv(game, room)[group]?.plates.map(({ state }) => state);
const progress = ({ game, room }: Play) => platesForTv(game, room)[0]?.progress;

const readyForHold = () => playWith([bed], { strongman: A, handyman: B, tiny: AT_CLOCK });
/** Four elves need three plates, and two stand on theirs. */
const readyForSameTime = () =>
  playWith([sameTime], { strongman: A, handyman: B, tiny: AT_CLOCK, keenEar: { x: 5, y: 2 } });

describe('a group that waits for a flag', () => {
  it.each([
    ['held', readyForHold],
    ['same time', readyForSameTime],
  ])('is dark and counts nothing, whoever stands on it and for how long: %s', (_way, ready) => {
    const play = ready();
    for (const ms of [0, 1, 1001, 3000, 1_000_000]) {
      play.wait(ms);
      expect(states(play)).toEqual(['dark', 'dark', 'dark']);
      expect(progress(play)).toBeNull();
      for (const tile of [A, B, C]) expect(plateUnder(play.game, play.room, tile)).toBeNull();
      expect(play.game.plates).toEqual({});
      expect(play.game.flags).toEqual([]);
      expect(play.game.toasts).toEqual({});
    }
  });

  it('shines at once when the flag is set, and a hold starts from this moment', () => {
    const play = readyForHold();
    play.wait(60_000);
    windUp(play);
    expect(states(play)).toEqual(['occupied', 'occupied', 'dark']);
    expect(progress(play)).toEqual({ occupied: 2, needed: 2, sameTime: false, secondsLeft: 3 });
    expect(plateUnder(play.game, play.room, A)).toEqual({ occupied: 2, needed: 2, goneOut: false });
    play.wait(2999);
    expect(play.game.flags).toEqual(['clockOn']);
    play.wait(1);
    expect(play.game.flags).toEqual(['clockOn', 'awake']);
    expect(states(play)).toEqual(['done', 'done', 'done']);
    expect(Object.keys(play.game.toasts).sort()).toEqual(['handyman', 'strongman', 'tiny']);
  });

  it('gives those who already stand there one second for "same time"', () => {
    const play = readyForSameTime();
    play.wait(60_000);
    windUp(play);
    expect(states(play)).toEqual(['occupied', 'occupied', 'shining']);
    play.wait(1000);
    expect(states(play)).toEqual(['occupied', 'occupied', 'shining']);
    play.wait(1);
    expect(states(play)).toEqual(['out', 'out', 'shining']);
    play.walk('keenEar', C);
    expect(play.game.flags).toEqual(['clockOn']);
  });

  it('is done when the last one comes in this second', () => {
    const play = readyForSameTime();
    play.wait(60_000);
    windUp(play);
    play.wait(1000);
    play.walk('keenEar', C);
    expect(play.game.flags).toEqual(['clockOn', 'awake']);
  });

  it('works like any other when the elves come after the flag', () => {
    const play = playWith([bed], { strongman: { x: 1, y: 2 }, handyman: B, tiny: AT_CLOCK });
    windUp(play);
    expect(states(play)).toEqual(['shining', 'occupied', 'dark']);
    play.wait(5000);
    play.walk('strongman', A);
    play.wait(2999);
    expect(play.game.flags).toEqual(['clockOn']);
    play.wait(1);
    expect(play.game.flags).toEqual(['clockOn', 'awake']);
  });

  it.each([
    ['before it', [power, afterPower], 1],
    ['after it', [afterPower, power], 0],
  ])('starts in the moment in which another group %s in the file sets the flag', (_case, plates, i) => {
    const play = playWith(plates, { strongman: D, handyman: E, tiny: A, keenEar: B });
    expect(play.game.plates.bed).toBeUndefined();
    play.wait(1999);
    expect(states(play, i)).toEqual(['dark', 'dark', 'dark']);
    play.wait(1);
    expect(play.game.flags).toEqual(['powerOn']);
    expect(states(play, i)).toEqual(['occupied', 'occupied', 'dark']);
    play.wait(2999);
    expect(play.game.flags).toEqual(['powerOn']);
    play.wait(1);
    expect(play.game.flags).toEqual(['powerOn', 'awake']);
  });

  it('is dark for a player who is lost and comes back, and then needs the plate of this player again', () => {
    const play = readyForHold();
    play.lose('handyman');
    play.wait(5000);
    play.comeBack('handyman');
    expect(play.game.tiles.handyman).toEqual(B);
    expect(play.game.plates).toEqual({});
    expect(states(play)).toEqual(['dark', 'dark', 'dark']);

    play.lose('handyman');
    play.lose('strongman');
    windUp(play);
    expect(states(play)).toEqual(['shining', 'dark', 'dark']);
    play.comeBack('strongman');
    expect(states(play)).toEqual(['occupied', 'shining', 'dark']);
    play.comeBack('handyman');
    expect(states(play)).toEqual(['occupied', 'occupied', 'dark']);
    play.wait(3000);
    expect(play.game.flags).toEqual(['clockOn', 'awake']);
  });
});
