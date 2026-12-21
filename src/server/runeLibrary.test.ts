import { afterEach, describe, expect, it } from 'vitest';
import { BOOKS, Solver } from '../../content/rooms/testRuneLibrary';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { BOOK_SIGNS, type BookSign } from '../shared/rooms/objects';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The Rune Library over real connections: what may be seen on which screen. It comes after the Packing Room in an
// adventure of its own.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('Sen, śnieg, pieśń', 'Sleep, snow, song', 'runeReader'),
    ...bothOf('Gwiazda to śnieg', 'The star is snow', 'keenEar'),
    ...bothOf('Serce to ogień', 'The heart is fire', 'uvTorch'),
  ],
  normal: [
    ...bothOf('Śnieg, ogień, śnieg', 'Snow, fire, snow', 'runeReader'),
    ...bothOf('Serce to sen', 'The heart is sleep', 'keenEar'),
    ...bothOf('Śnieg to księżyc', 'Snow is the moon', 'uvTorch'),
  ],
  hard: [
    ...bothOf('Pieśń zaczyna', 'Song begins', 'runeReader'),
    ...bothOf('Gwiazda to ani', 'The star is neither', 'keenEar'),
    ...bothOf('Sen to kropla', 'Sleep is the drop', 'uvTorch'),
  ],
};
const SPELLS: Record<Level, readonly BookSign[]> = {
  easy: ['moon', 'star', 'drop', 'heart'],
  normal: ['moon', 'star', 'moon', 'drop'],
  hard: ['star', 'drop', 'moon', 'star'],
};
/** What the door says while the fourth book is still closed. */
const WRONG: Record<Level, string> = {
  easy: 'Jeszcze nie to zaklęcie. Sprawdźcie czwartą księgę!',
  normal: 'Drzwi milczą. W księgach stoi inne zaklęcie niż na tablicy.',
  hard: 'Drzwi milczą. W księgach stoi inne zaklęcie niż na tablicy.',
};
const AWAKE = 'Hu! Drzwi się obudziły, a jedna z ksiąg zaczęła świecić!';

function bothOf(pl: string, en: string, elf: ElfId): (readonly [string, ElfId])[] {
  return [
    [pl, elf],
    [en, elf],
  ];
}

function adventuresOf(): Adventures {
  const on = (level: Level) =>
    onOneFloor(loadRoom('packing-room-v1', ROOMS_DIR, level), loadRoom('rune-library', ROOMS_DIR, level));
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Six players in the Rune Library, and everything that is sent from its map on. */
async function inLibrary(level: Level) {
  const family = await FamilyGame.start(running, adventuresOf(), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  const earlyDigits = digitsBeforeTheSpell(family);
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('rune-library', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, earlyDigits, opened, play };
}

/** Collects the places of the digits that a phone gets while no phone has got the message about the right spell yet. */
function digitsBeforeTheSpell(family: FamilyGame): Set<number> {
  const places = new Set<number>();
  let isAwake = false;
  for (const { socket } of family.phones.values()) {
    socket.on('message', (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.t !== 'phoneView') return;
      if (JSON.stringify(message.toast).includes(AWAKE)) isAwake = true;
      if (message.closeUp?.digit && !isAwake) places.add(message.closeUp.digit.place);
    });
  }
  return places;
}

describe('the Rune Library after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed after a wrong spell and tells no secrets: %s',
    async (level) => {
      const { family, frames, earlyDigits, opened, play } = await inLibrary(level);
      expect(opened).toMatchObject({ room: { id: 'rune-library', cols: 14, rows: 10, tileWidth: 72 } });
      expect(opened.objects.filter(({ look }) => look === 'book').map(({ id }) => id)).toEqual(BOOKS);
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual([]);

      new Solver(play).solve({ mistake: true });
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: {
          pl: 'Cicho sza! Biblioteka otwarta. Coraz bliżej Mikołaja!',
          en: 'Shhh! The library is open. Santa is getting closer!',
        },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual(['door']);
      expect(end.objects.flatMap(({ sign }) => sign ?? [])).toEqual(SPELLS[level]);

      checkTv(frames.tv, play, level);
      checkPhones(frames, play, level);
      expect([...earlyDigits].sort()).toEqual([1, 2]);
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
  expect(flags).toEqual(expect.arrayContaining(['spellDone', 'thirdReady', 'book4Drop']));
  // With quotes, because the flags of the books begin with their ids.
  const quoted = [...new Set([...flags, 'doorOpen'])].map((flag) => `"${flag}"`);
  return [codeIn(room), ...quoted, 'signWhen', 'openWhen', 'setFlag'];
}

function checkTv(tv: readonly string[], play: RecordedPlay, level: Level): void {
  const { room } = play;
  const names = room.objects.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  expect(names).toHaveLength(20);
  const messages = [
    ...['Szeleści', 'rustles', 'Zaklęcie', 'zaklęcie', 'spell', 'Drzwi milczą', 'Silence'],
    ...['Hu!', 'awake', 'świeci', 'glow', 'Pulpit', 'The stand'],
  ];
  expect(tv.length).toBeGreaterThan(100);
  const all = tv.join('\n');
  const clues = CLUES_OF[level].map(([clue]) => clue);
  for (const secret of [...secretsOf(play), ...messages, ...clues, ...names, '"keypad"']) {
    expect(all).not.toContain(secret);
  }
  expect(all).not.toMatch(/"digit":\{/);

  // One page after the other, then the door. Neither the wrong nor the right attempt at the door is one of these pictures.
  const pages: string[] = [];
  const books = BOOKS.map(() => 'closed');
  SPELLS[level].forEach((right, i) => {
    for (const sign of BOOK_SIGNS.slice(0, BOOK_SIGNS.indexOf(right) + 1)) {
      books[i] = sign;
      pages.push(books.join());
    }
  });
  const pictures = picturesIn(tv).filter((picture, i, before) => picture !== before[i - 1]);
  expect(pictures).toEqual(['closed,closed,closed,closed', ...pages, `${books.join()},door`]);
}

/** What the books show in every view of the room, and whether the door is open. All the rest is always the same. */
function picturesIn(tv: readonly string[]): string[] {
  const views = tv.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && message.scene === 'room' ? [message] : [];
  });
  const [first] = views;
  /** All that the TV gets, without what may change: the elves, the time, the runes and the open door. */
  const fixed = ({ players, objects, elapsedMs, ...rest }: (typeof views)[number]): unknown => ({
    ...{ ...rest, hasTime: elapsedMs >= 0 },
    players: players.map(({ id, name, elf, connected }) => ({ id, name, elf, connected })),
    objects: objects.map(({ id, look, tiles }) => ({ id, look, tiles })),
  });
  return views.map((view) => {
    expect(fixed(view)).toEqual(first && fixed(first));
    for (const object of view.objects) {
      const isOpenBook = object.look === 'book' && object.sign !== undefined;
      expect(Object.keys(object).sort()).toEqual([
        ...['id', 'look', 'open'],
        ...(isOpenBook ? ['sign'] : []),
        'tiles',
      ]);
    }
    const books = view.objects.filter(({ look }) => look === 'book').map(({ sign }) => sign ?? 'closed');
    return [...books, ...view.objects.flatMap(({ id, open }) => (open ? [id] : []))].join();
  });
}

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
  // One player hears about the wrong spell, and one about the right one.
  for (const message of [WRONG[level], AWAKE]) {
    expect(
      ELF_IDS.filter((elf) => sentTo(elf).includes(message)),
      message,
    ).toHaveLength(1);
  }
}
