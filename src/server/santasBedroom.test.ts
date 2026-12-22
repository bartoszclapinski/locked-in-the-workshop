import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testSantasBedroom';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS } from '../shared/lobby/level';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { openTv, receive, receiveMap, send } from './testPlayers';
import { carriedBy, carriedIn } from './testReplay';
import { closeAll, familyRooms } from './testServer';

// Santa's Bedroom as the last room over real connections: its end, and what may be seen on which screen.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** Without the ones that are the same as the one before. */
const changesOf = <T>(all: readonly T[]): T[] => all.filter((one, i) => i === 0 || one !== all[i - 1]);

const TITLE = { pl: 'Mikołaj wstał!', en: 'Santa is up!' };
const ENDING = [
  {
    pl: 'Sanie już lecą, a worek jest pełen prezentów.',
    en: 'The sleigh is on its way with a sack full of presents.',
  },
  {
    pl: '„Dziękuję, elfy! Bez was przespałbym święta!”',
    en: '“Thank you, elves! I would have slept through it all!”',
  },
  { pl: 'Wesołych Świąt!', en: 'Merry Christmas!' },
];

/** Who may see which digit of the code; the fourth one is for everybody. */
const DIGIT_OF: Partial<Record<ElfId, number>> = { strongman: 1, tiny: 2, handyman: 3, keenEar: 5 };
/** A part of each clue, and who may read it. */
const CLUES: readonly (readonly [string, ElfId])[] = [
  ['w czerwonym prezencie', 'keenEar'],
  ['in the red present', 'keenEar'],
  ['w niebieskim prezencie', 'runeReader'],
  ['in the blue present', 'runeReader'],
  ['„Czapka:', 'uvTorch'],
  ['“Hat:', 'uvTorch'],
];

describe("the adventure up to Santa's Bedroom", () => {
  it.each(LEVELS)(
    'ends with the ending, which comes again for a new TV, and tells no secrets: %s',
    async (level) => {
      const adventures = familyRooms('packing-room-v1', 'santas-bedroom');
      const family = await FamilyGame.start(running, adventures, level);
      const { server, tv, phones, host } = family;
      const first = await family.leavePackingRoom();
      expect(first).toMatchObject({ hasNextRoom: true, ending: null });

      const frames = family.frames();
      send(host, { t: 'nextRoom' });
      expect((await receiveMap(tv)).floors.map(({ name }) => name.en)).toEqual(['Ground floor', 'Attic']);
      const room = loadRoom('santas-bedroom', ROOMS_DIR, level);
      const opened = await family.nextRoom();
      expect(opened.room).toEqual({
        ...{ id: 'santas-bedroom', cols: 12, rows: 10, tileWidth: 72 },
        ...{ number: 2, name: { pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" } },
      });
      expect(opened.items).toHaveLength(level === 'easy' ? 4 : 5);

      const play = new RecordedPlay(room, ELF_IDS, TEST_SEED);
      new Solver(play).solve();
      await family.replay(frames, play);

      // Fails after 1 second.
      const end = await family.roomDone();
      expect(end).toMatchObject({
        ...{ title: TITLE, ending: ENDING, hostId: 'p1' },
        ...{ hasNextRoom: false, totalSeconds: first.seconds + end.seconds },
        players: ELF_IDS.map((elf) => ({ elf, connected: true })),
      });
      expect(end.seconds).toBeGreaterThan(0);
      for (const [elf, phone] of phones) {
        const done = await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
        expect(done).toMatchObject({ hasNextRoom: false, isHost: elf === 'strongman', film: true });
      }
      expect(await (await openTv(server)).next()).toEqual(end);

      checkSecrets(frames, play, codeIn(room));
      checkFilm(frames);

      const ear = family.phoneOf('keenEar');
      send(ear, { t: 'playAgain' });
      expect(await receive(ear, 'error')).toMatchObject({ code: 'notAllowed' });
      const again = family.frames();
      expect(await family.playAgain()).toMatchObject({ scene: 'room', room: { id: 'packing-room-v1' } });
      await family.everyPhone('pad');
      for (const [elf, sent] of again.phones) {
        expect(sent.length, elf).toBeGreaterThan(0);
        expect(sent.join('\n'), elf).not.toContain('"film"');
      }
    },
    60_000,
  );
});

/** Only the end itself says that a film comes, and only to the phones: the TV knows it from the ending. */
function checkFilm(frames: Frames): void {
  expect(frames.tv.join('\n')).not.toContain('"film"');
  for (const [elf, sent] of frames.phones) {
    const isDone = (raw: string): boolean => raw.includes('"screen":"done"');
    const first = sent.findIndex((raw) => raw.includes('"film"'));
    expect(first, elf).toBeGreaterThan(20);
    expect(isDone(sent[first] ?? ''), elf).toBe(true);
    expect(sent.slice(0, first).filter(isDone), elf).toEqual([]);
  }
}

/** What was sent in the bedroom; `play` knows who carried what. */
function checkSecrets(frames: Frames, play: RecordedPlay, code: string): void {
  const { room, steps } = play;
  const flags = ['nightstandFull', 'wardrobeFull', 'treeFull', 'clockOn', 'awake'];
  const onServer = [...room.items.map(({ id }) => `"${id}"`), code, ...flags, 'waitsFor', 'shinesWhen'];
  const things = [
    ...['kakao', 'cocoa', 'okulary', 'glasses', 'czapka', 'hat:', 'fioletowy', 'belt', 'niespodziank'],
    ...['surprise', 'prezent"', 'present"}'],
  ];
  const isEnd = (raw: string): boolean => raw.includes('"scene":"roomDone"');

  expect(frames.tv.filter((raw) => !isEnd(raw)).length).toBeGreaterThan(300);
  expect(frames.tv.filter(isEnd)).toHaveLength(1);
  const onScreen = frames.tv.join('\n');
  for (const secret of [...onServer, ...CLUES.map(([clue]) => clue)]) expect(onScreen).not.toContain(secret);
  for (const thing of things) expect(onScreen.toLowerCase()).not.toContain(thing);
  expect(onScreen).not.toMatch(/"digit":\{/);

  const sentences = [TITLE, ...ENDING].flatMap(({ pl, en }) => [pl, en]);
  const beforeTheEnd = frames.tv.filter((raw) => !isEnd(raw)).join('\n');
  for (const sentence of sentences) {
    expect(beforeTheEnd).not.toContain(sentence);
    expect(onScreen).toContain(sentence);
  }

  for (const [elf, sent] of frames.phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
    const all = sent.join('\n');
    for (const secret of [...onServer, ...sentences]) expect(all, elf).not.toContain(secret);

    const carried = steps.map(({ game }) => carriedBy(game, elf, room).name);
    expect(changesOf(carriedIn(sent).map(({ name }) => name)), elf).toEqual(changesOf([null, ...carried]));

    const places = [...all.matchAll(/"digit":\{[^}]*"place":(\d)/g)].map(([, place]) => Number(place));
    const own = [DIGIT_OF[elf], 4].filter((place) => place !== undefined && place <= code.length);
    expect([...new Set(places)].sort(), elf).toEqual(own.sort());
    for (const [clue, reader] of CLUES) {
      if (elf === reader) expect(all, elf).toContain(clue);
      else expect(all, elf).not.toContain(clue);
    }
  }
}
