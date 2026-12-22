import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testToyWorkshop';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { TOY_SIGNS } from '../shared/rooms/objects';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The Toy Workshop over real connections: what may be seen on which screen. It comes after the Packing Room in an
// adventure of its own.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('Pierwszy gra miś', 'The bear plays first', 'runeReader'),
    ...bothOf('Drugi gra bęben', 'The drum plays second', 'keenEar'),
    ...bothOf('Trzecia gra kaczka', 'The duck plays third', 'uvTorch'),
  ],
  normal: [
    ...bothOf('Pierwsza gra kaczka', 'The duck plays first', 'runeReader'),
    ...bothOf('Drugi gra miś', 'The bear plays second', 'keenEar'),
    ...bothOf('Trzeci gra bęben', 'The drum plays third', 'uvTorch'),
  ],
  hard: [
    ...bothOf('Pierwszy gra pociąg', 'The train plays first', 'runeReader'),
    ...bothOf('która potrzebuje pałeczek', 'the toy that needs sticks', 'keenEar'),
    ...bothOf('Szósty dźwięk jest taki', 'The sixth note is the same', 'uvTorch'),
  ],
};
/** After these the melody starts again, or on Easy waits. */
const WRONG: Record<Level, string> = {
  easy: 'Jeszcze nie teraz',
  normal: 'To nie ten dźwięk',
  hard: 'Coś się nie zgadzało',
};

function bothOf(pl: string, en: string, elf: ElfId): (readonly [string, ElfId])[] {
  return [
    [pl, elf],
    [en, elf],
  ];
}

function adventuresOf(): Adventures {
  const on = (level: Level) =>
    onOneFloor(loadRoom('packing-room-v1', ROOMS_DIR, level), loadRoom('toy-workshop', ROOMS_DIR, level));
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Six players in the Toy Workshop, and everything that is sent from its map on. */
async function inToyWorkshop(level: Level) {
  const family = await FamilyGame.start(running, adventuresOf(), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('toy-workshop', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, opened, play };
}

describe('the Toy Workshop after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed after a wrong note and tells no secrets: %s',
    async (level) => {
      const { family, frames, opened, play } = await inToyWorkshop(level);
      expect(opened).toMatchObject({ room: { id: 'toy-workshop', cols: 14, rows: 10, tileWidth: 72 } });
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual(TOY_SIGNS);

      new Solver(play).solve({ mistake: true });
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: {
          pl: 'Co za koncert! Zabawki są gotowe na święta!',
          en: 'What a concert! The toys are ready for Christmas!',
        },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual(['door', ...TOY_SIGNS]);

      checkTv(frames.tv, play, level);
      checkPhones(frames, play, level);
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
  expect(flags).toContain('concert');
  return [codeIn(room), 'doorOpen', ...new Set(flags.map((flag) => `"${flag}"`)), 'openWhen', 'setFlag'];
}

function checkTv(tv: readonly string[], play: RecordedPlay, level: Level): void {
  const { room } = play;
  const names = room.objects.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  expect(names).toHaveLength(22);
  const messages = [
    ...['Gra! To był', 'It plays!', 'właśnie grała', 'has just played', 'Koncert!', 'A concert!'],
    ...[WRONG[level], 'od początku', 'from the start', 'może już grać', 'can play now', 'nie ma pałeczek'],
  ];
  expect(tv.length).toBeGreaterThan(150);
  const all = tv.join('\n');
  const clues = CLUES_OF[level].map(([clue]) => clue);
  for (const secret of [...secretsOf(play), ...messages, ...clues, ...names, '"keypad"']) {
    expect(all).not.toContain(secret);
  }
  expect(all).not.toMatch(/"digit":\{/);

  // Never more than one toy until the concert; a wrong note on Hard is one more toy like every other.
  const views = roomViews(tv);
  checkMistakes(views, level);
  const open = views.map(({ toys }) => toys);
  const concert = open.findIndex((toys) => toys.length > 1);
  expect(concert).toBeGreaterThan(50);
  for (const toys of open.slice(concert)) expect(toys).toEqual(TOY_SIGNS);
  const played = open.slice(0, concert).filter((toys, i) => toys.join() !== open[i - 1]?.join());
  expect(played.map((toys) => toys.join())).toEqual(PLAYED[level]);
}

/** What shines one after the other until the concert, with one wrong note. */
const PLAYED: Record<Level, readonly string[]> = {
  easy: ['', 'bear', 'drum', 'duck'],
  normal: ['', 'duck', '', 'duck', 'bear', 'drum', 'train', 'duck'],
  hard: [
    ...['', 'train', 'duck', 'bear', 'duck', 'drum', 'train', ''],
    ...['train', 'drum', 'bear', 'duck', 'drum', 'train'],
  ],
};

/** The toys that shine when the count of mistakes grows, before and after: the TV hears the bonk there. */
const ANSWERED: Record<Level, (toys: string) => readonly string[]> = {
  // "Not yet" changes no toy.
  easy: (toys) => [toys, toys],
  normal: () => ['duck', ''],
  // Only after the seventh note.
  hard: () => ['train', ''],
};

/** The count of mistakes never goes down and grows once, by one, in the view where the wrong note is answered. */
function checkMistakes(views: readonly RoomView[], level: Level): void {
  const grows = views.flatMap(({ mistakes }, i) => {
    const before = views[i - 1]?.mistakes ?? 0;
    expect(mistakes).toBeGreaterThanOrEqual(before);
    return mistakes > before ? [i] : [];
  });
  expect(grows).toHaveLength(1);
  const [i = 0] = grows;
  const [before, after] = [views[i - 1], views[i]];
  expect([before?.mistakes, after?.mistakes]).toEqual([0, 1]);
  const toys = [before?.toys.join(), after?.toys.join()];
  expect(toys).toEqual(ANSWERED[level](toys[0] ?? ''));
}

interface RoomView {
  readonly toys: string[];
  readonly mistakes: number;
}

/** The open toys and the count of mistakes in every view of the room. Everything else of an object is always the same. */
function roomViews(tv: readonly string[]): RoomView[] {
  const views = tv.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && message.scene === 'room' ? [message] : [];
  });
  const [first] = views;
  /** All that the TV gets, without what may change: the elves, the time, the count and which toy or door is open. */
  const fixed = ({ players, objects, elapsedMs, mistakes, ...rest }: (typeof views)[number]): unknown => ({
    ...{ ...rest, hasTime: elapsedMs >= 0, hasCount: mistakes >= 0 },
    players: players.map(({ id, name, elf, connected }) => ({ id, name, elf, connected })),
    objects: objects.map((object) => ({ ...object, open: null })),
  });
  return views.map((view) => {
    expect(fixed(view)).toEqual(first && fixed(first));
    const toys = view.objects.flatMap(({ id, look, open }) => (look === 'toy' && open ? [id] : []));
    return { toys, mistakes: view.mistakes };
  });
}

function checkPhones({ phones }: Frames, play: RecordedPlay, level: Level): void {
  const length = codeIn(play.room).length;
  const places = new Set<number>();
  for (const [elf, sent] of phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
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
  // One player hears about the mistake.
  expect(ELF_IDS.filter((elf) => sentTo(elf).includes(WRONG[level]))).toHaveLength(1);
}
