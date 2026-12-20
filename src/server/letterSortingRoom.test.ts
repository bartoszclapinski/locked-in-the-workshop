import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testLetterSortingRoom';
import type { TvObject } from '../shared/game/tvView';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The Letter Sorting Room over real connections: what may be seen on which screen. Before it is on the list of the
// adventure, it comes after the Packing Room in an adventure of its own.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const DRAWERS = ['star', 'bell', 'heart', 'moon', 'mitten', 'snowflake', 'sun', 'drop'];

/** Who may see which digits of the code: the letter is for everybody. */
const DIGITS_OF: Record<ElfId, readonly number[]> = {
  ...{ strongman: [1, 2], tiny: [1, 3], handyman: [1, 4], runeReader: [1, 5] },
  ...{ uvTorch: [1], keenEar: [1] },
};
/** On Easy the counter shows no digit, and only on Hard the runes do. */
const DIGITS_ON: Record<Level, readonly number[]> = {
  easy: [1, 2, 3],
  normal: [1, 2, 3, 4],
  hard: [1, 2, 3, 4, 5],
};

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('List leży w szufladzie', 'The letter is in the drawer', 'runeReader'),
    ...bothOf('Na ścianie z runami', 'On the wall with the runes', 'keenEar'),
    ...bothOf('Nie słońce.', 'Not the sun.', 'uvTorch'),
  ],
  normal: [
    ...bothOf('Szukaj gwiazdki', 'Look for the star', 'runeReader'),
    ...bothOf('Nie na ścianie z drzwiami', 'Not on the wall with the door', 'keenEar'),
    ...bothOf('nie serce, nie dzwonek', 'not the heart, not the bell', 'uvTorch'),
  ],
  hard: [
    ...bothOf('Wisi tuż obok słońca', 'It hangs right next to the sun', 'runeReader'),
    ...bothOf('Nie na ścianie z drzwiami', 'Not on the wall with the door', 'keenEar'),
    ...bothOf('Nie na końcu rzędu', 'Not at the end of a row', 'uvTorch'),
  ],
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
      loadRoom('letter-sorting-room', ROOMS_DIR, level),
    );
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Six players in the Letter Sorting Room, and everything that is sent from its map on. */
async function inLetterSortingRoom(level: Level) {
  const family = await FamilyGame.start(running, adventuresOf(), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('letter-sorting-room', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, opened, play };
}

describe('the Letter Sorting Room after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed and tells no secrets: %s',
    async (level) => {
      const { family, frames, opened, play } = await inLetterSortingRoom(level);
      expect(opened).toMatchObject({
        room: { id: 'letter-sorting-room', cols: 14, rows: 10, tileWidth: 72 },
      });
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual(DRAWERS);

      new Solver(play).solve();
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: {
          pl: 'Listy posortowane, Mikołaj je przeczyta!',
          en: 'Letters sorted, Santa will read them!',
        },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual(['door', 'snowflake']);

      checkSecrets(frames, play, level);
    },
    60_000,
  );
});

/** What was sent in the Letter Sorting Room. */
function checkSecrets(frames: Frames, { room }: RecordedPlay, level: Level): void {
  const code = codeIn(room);
  const clues = CLUES_OF[level];
  const onServer = [
    ...[code, 'letterFound', 'machineOn', 'doorOpen', '"pedals"'],
    ...['openWhen', 'setFlag', 'without', 'Kochany', 'Dear Santa'],
  ];
  const names = room.objects.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  expect(names).toHaveLength(30);
  const messages = [
    'Same rysunki',
    'Only drawings',
    'Runy wiedzą',
    'Jest! List',
    'Pełna listów',
    'Full of letters',
  ];

  expect(frames.tv.length).toBeGreaterThan(300);
  const onScreen = frames.tv.join('\n');
  for (const secret of [...onServer, ...messages, ...clues.map(([clue]) => clue), ...names]) {
    expect(onScreen).not.toContain(secret);
  }
  expect(onScreen).not.toMatch(/"digit":\{/);
  expect(onScreen).not.toContain('"keypad"');
  checkDrawersOnTv(frames.tv);

  for (const [elf, sent] of frames.phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
    const all = sent.join('\n');
    for (const secret of [code, 'letterFound', 'machineOn', 'doorOpen', '"pedals"', 'openWhen', 'setFlag']) {
      expect(all, elf).not.toContain(secret);
    }
    for (const raw of sent) {
      const message = JSON.parse(raw) as ServerMessage;
      if (message.t !== 'phoneView') continue;
      // Only while the elf looks at it.
      const { closeUp, ...rest } = message;
      const outside = JSON.stringify(rest);
      for (const [clue] of clues) expect(outside, elf).not.toContain(clue);
      expect(outside, elf).not.toContain('Kochany');
      if (closeUp === null) expect(outside, elf).not.toMatch(/"digit":\{/);
    }
    const places = [...all.matchAll(/"digit":\{[^}]*"place":(\d)/g)].map(([, place]) => Number(place));
    const own = DIGITS_OF[elf].filter((place) => DIGITS_ON[level].includes(place));
    expect([...new Set(places)].sort(), elf).toEqual(own);
    for (const [clue, reader] of clues) expect(all.includes(clue), `${elf}, ${clue}`).toBe(elf === reader);
  }
}

/** Until the letter is found, the eight drawers differ only in their id, sign and tile, and none is open. */
function checkDrawersOnTv(tv: readonly string[]): void {
  const drawersIn = (raw: string): TvObject[] | null => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && 'objects' in message
      ? message.objects.filter(({ look }) => look === 'drawers')
      : null;
  };
  const views = tv.flatMap((raw) => {
    const drawers = drawersIn(raw);
    return drawers === null ? [] : [drawers];
  });
  const found = views.findIndex((drawers) => drawers.some(({ open }) => open));
  expect(found).toBeGreaterThan(10);
  for (const drawers of views.slice(0, found)) {
    expect(drawers.map(({ id }) => id)).toEqual(DRAWERS);
    for (const { id, sign, tiles, ...rest } of drawers) {
      expect([sign, tiles.length], id).toEqual([id, 1]);
      expect(rest, id).toEqual({ look: 'drawers', open: false });
    }
  }
  for (const drawers of views.slice(found)) {
    expect(drawers.filter(({ open }) => open).map(({ id }) => id)).toEqual(['snowflake']);
  }
}
