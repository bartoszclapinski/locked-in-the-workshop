import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testGingerbreadKitchen';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { COOKIE_SIGNS } from '../shared/rooms/objects';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The Gingerbread Kitchen over real connections: what may be seen on which screen. It comes after the Packing Room in an
// adventure of its own.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('Wszystkie gwiazdki', 'All the stars', 'runeReader'),
    ...bothOf('Z serc lukier ma', 'Of the hearts', 'keenEar'),
    ...bothOf('Księżyce z lukrem', 'Moons with icing', 'uvTorch'),
  ],
  normal: [
    ...bothOf('Gwiazdki z lukrem', 'Stars with icing', 'runeReader'),
    ...bothOf('Serce ma lukier', 'A heart has icing', 'keenEar'),
    ...bothOf('W każdym rzędzie dwa', 'Two with icing in every row', 'uvTorch'),
  ],
  hard: [
    ...bothOf('Dwie gwiazdki mają lukier', 'Two stars have icing', 'runeReader'),
    ...bothOf('Księżyc ma lukier', 'A moon has icing', 'keenEar'),
    ...bothOf('Tylko jedno serce', 'Only one heart is plain', 'uvTorch'),
  ],
};
/** What the oven says when the last moon is missing. */
const WRONG: Record<Level, string> = {
  easy: 'Jeszcze nie. Sprawdźcie księżyce!',
  normal: 'Jeszcze nie. W przepisie lukier jest inaczej.',
  hard: 'Jeszcze nie. W przepisie lukier jest inaczej.',
};
const ICED: Record<Level, readonly string[]> = {
  easy: ['star1', 'star2', 'star3', 'star4', 'heart1', 'moon2', 'moon3'],
  normal: ['star1', 'star4', 'heart2', 'heart3', 'moon1', 'moon2', 'moon3'],
  hard: ['star2', 'star3', 'heart1', 'heart2', 'heart3', 'moon2', 'moon3', 'moon4'],
};

function bothOf(pl: string, en: string, elf: ElfId): (readonly [string, ElfId])[] {
  return [
    [pl, elf],
    [en, elf],
  ];
}

function adventuresOf(): Adventures {
  const on = (level: Level) =>
    onOneFloor(
      loadRoom('packing-room-v1', ROOMS_DIR, level),
      loadRoom('gingerbread-kitchen', ROOMS_DIR, level),
    );
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Six players in the Gingerbread Kitchen, and everything that is sent from its map on. */
async function inKitchen(level: Level) {
  const family = await FamilyGame.start(running, adventuresOf(), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  const lateDigits = digitsBeforeTheOven(family, frames);
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('gingerbread-kitchen', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, lateDigits, opened, play };
}

/** Collects the places of the digits that a phone gets while the TV has not shown a hot oven yet. */
function digitsBeforeTheOven(family: FamilyGame, { tv }: Frames): Set<number> {
  const places = new Set<number>();
  for (const { socket } of family.phones.values()) {
    socket.on('message', (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.t !== 'phoneView' || !message.closeUp?.digit) return;
      if (!roomViews(tv).some(({ objects }) => objects.some(({ id, open }) => id === 'oven' && open))) {
        places.add(message.closeUp.digit.place);
      }
    });
  }
  return places;
}

describe('the Gingerbread Kitchen after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed after a wrong pattern and tells no secrets: %s',
    async (level) => {
      const { family, frames, lateDigits, opened, play } = await inKitchen(level);
      expect(opened).toMatchObject({
        room: { id: 'gingerbread-kitchen', cols: 14, rows: 10, tileWidth: 72 },
      });
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual(
        COOKIE_SIGNS.flatMap((sign) => [sign, sign, sign, sign]),
      );

      new Solver(play).solve({ mistake: true });
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: {
          pl: 'Pierniki gotowe! Mikołaj będzie zachwycony!',
          en: 'The gingerbread is ready! Santa will love it!',
        },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual([
        ...['door', 'oven'],
        ...ICED[level],
      ]);

      checkTv(frames.tv, play, level);
      checkPhones(frames, play, level);
      expect([...lateDigits].sort()).toEqual([1, 2]);
    },
    60_000,
  );
});

function secretsOf({ room }: RecordedPlay): string[] {
  const flags = room.objects.flatMap(({ rules }) =>
    rules.flatMap(({ effects }) =>
      effects.flatMap((effect) => (effect.type === 'setFlag' ? effect.flag : [])),
    ),
  );
  expect(flags).toEqual(expect.arrayContaining(['baked', 'ovenReady', 'moon4Iced']));
  // With quotes, because the flags of the cookies begin with their ids.
  const quoted = [...new Set([...flags, 'doorOpen'])].map((flag) => `"${flag}"`);
  return [codeIn(room), ...quoted, 'openWhen', 'setFlag'];
}

function checkTv(tv: readonly string[], play: RecordedPlay, level: Level): void {
  const { room } = play;
  const names = room.objects.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  expect(names).toHaveLength(38);
  const messages = [
    ...['ma lukier', 'has icing', 'zlizany', 'licked', 'Jeszcze nie', 'Not yet', 'Upieczone', 'Baked!'],
    ...['Drzwiczki', 'oven door', 'nie ruszamy', 'leave this', 'Rzędy', 'Count the rows'],
  ];
  expect(tv.length).toBeGreaterThan(100);
  const all = tv.join('\n');
  const clues = CLUES_OF[level].map(([clue]) => clue);
  for (const secret of [...secretsOf(play), ...messages, ...clues, ...names, '"keypad"']) {
    expect(all).not.toContain(secret);
  }
  expect(all).not.toMatch(/"digit":\{/);

  // One cookie after the other, then the oven, then the door. The wrong attempt is not one of these pictures.
  const cookies = ICED[level].map((_id, i) => ICED[level].slice(0, i + 1));
  const right = cookies.at(-1) ?? [];
  const pictures = openIn(tv).filter((open, i, before) => open.join() !== before[i - 1]?.join());
  expect(pictures).toEqual([[], ...cookies, ['oven', ...right], ['door', 'oven', ...right]]);
}

const roomViews = (tv: readonly string[]) =>
  tv.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && message.scene === 'room' ? [message] : [];
  });

/** What is open in every view of the room. Everything else of an object is always the same. */
function openIn(tv: readonly string[]): string[][] {
  const views = roomViews(tv);
  const [first] = views;
  /** All that the TV gets, without what may change: the elves, the time and what is open. */
  const fixed = ({ players, objects, elapsedMs, ...rest }: (typeof views)[number]): unknown => ({
    ...{ ...rest, hasTime: elapsedMs >= 0 },
    players: players.map(({ id, name, elf, connected }) => ({ id, name, elf, connected })),
    objects: objects.map((object) => ({ ...object, open: null })),
  });
  return views.map((view) => {
    expect(fixed(view)).toEqual(first && fixed(first));
    for (const object of view.objects) {
      const fields = object.look === 'cookie' ? ['id', 'look', 'open', 'sign', 'tiles'] : NO_SIGN;
      expect(Object.keys(object).sort()).toEqual(fields);
    }
    return view.objects.flatMap(({ id, open }) => (open ? [id] : []));
  });
}
const NO_SIGN = ['id', 'look', 'open', 'tiles'];

function checkPhones({ phones }: Frames, play: RecordedPlay, level: Level): void {
  const length = codeIn(play.room).length;
  const places = new Set<number>();
  for (const [elf, sent] of phones) {
    expect(sent.length, elf).toBeGreaterThan(5);
    const all = sent.join('\n');
    for (const secret of secretsOf(play)) expect(all, elf).not.toContain(secret);
    for (const raw of sent) {
      const message = JSON.parse(raw) as ServerMessage;
      if (message.t !== 'phoneView') continue;
      // Only while the elf looks at it.
      const { closeUp, ...rest } = message;
      const outside = JSON.stringify(rest);
      for (const [clue] of CLUES_OF[level]) expect(outside, elf).not.toContain(clue);
      expect(outside, elf).not.toMatch(/"digit":\{/);
      if (closeUp?.digit) places.add(closeUp.digit.place);
    }
    for (const [clue, reader] of CLUES_OF[level]) {
      if (elf !== reader) expect(all, elf).not.toContain(clue);
    }
  }
  const sentTo = (elf: ElfId): string => phones.find(([one]) => one === elf)?.[1].join('\n') ?? '';
  for (const [clue, reader] of CLUES_OF[level]) expect(sentTo(reader), clue).toContain(clue);
  expect([...places].sort()).toEqual(Array.from({ length }, (_, i) => i + 1));
  // One player hears about the wrong pattern.
  expect(ELF_IDS.filter((elf) => sentTo(elf).includes(WRONG[level]))).toHaveLength(1);
}
