import { afterEach, describe, expect, it, vi } from 'vitest';
import { SMALL_CLOCKS, Solver } from '../../content/rooms/testClockTower';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import type { Adventures } from '../shared/rooms/adventure';
import { CLOCK_SIGNS, type ClockSign } from '../shared/rooms/objects';
import { roomNow } from '../shared/rooms/placedRoom';
import { onOneFloor } from '../shared/rooms/testAdventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The Clock Tower over real connections: what may be seen on which screen, and at which time. It comes after the Packing
// Room in an adventure of its own.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const CLOCKS = ['bigClock', ...SMALL_CLOCKS] as const;
/** Kitchen, stable, workshop. */
const RIGHT_TIMES: Record<Level, readonly ClockSign[]> = {
  easy: ['moon', 'bell', 'sun'],
  normal: ['star', 'moon', 'bell'],
  hard: ['sun', 'moon', 'moon'],
};
/** What the big clock shows at the end: the time of the last digit or of the last small clock. */
const LAST_TIME: Record<Level, ClockSign> = { easy: 'sun', normal: 'moon', hard: 'bell' };

interface Clue {
  /** A part of it in both languages. */
  readonly parts: readonly [pl: string, en: string];
  readonly reader: ElfId;
  readonly time: ClockSign;
}
const onRunes = (pl: string, en: string): Clue => ({ parts: [pl, en], reader: 'runeReader', time: 'moon' });
const ofCuckoo = (pl: string, en: string): Clue => ({ parts: [pl, en], reader: 'keenEar', time: 'bell' });
const inInk = (pl: string, en: string): Clue => ({ parts: [pl, en], reader: 'uvTorch', time: 'star' });
const CLUES_OF: Record<Level, readonly Clue[]> = {
  easy: [
    onRunes('Kuchnia wstaje w nocy', 'The kitchen gets up at night'),
    ofCuckoo('Stajnia wstaje rano', 'The stable gets up in the morning'),
    inInk('Warsztat wstaje w dzień', 'The workshop gets up by day'),
  ],
  normal: [
    onRunes('Wielki zegar rusza się raz', 'The big clock moves once'),
    ofCuckoo('W dzień nie wstaje nikt', 'Nobody gets up by day'),
    inInk('Warsztat nie wstaje', 'The workshop does not get up'),
  ],
  hard: [
    onRunes('Wielki zegar rusza się', 'The big clock moves'),
    ofCuckoo('Dwa zegary dzwonią razem', 'Two clocks ring together'),
    inInk('Stajnia wstaje w nocy', 'The stable gets up at night'),
  ],
};
/** What the crank says while the workshop is set too late. */
const WRONG: Record<Level, string> = {
  easy: 'Zgrzyt! Zegar warsztatu dzwoni o złej porze.',
  normal: 'Zgrzyt! Któryś mały zegar dzwoni o złej porze.',
  hard: 'Zgrzyt! Któryś mały zegar dzwoni o złej porze.',
};
const RUNNING = 'Bim-bam! Wieża działa! Obejrzyjcie wszystko jeszcze raz.';

function adventuresOf(): Adventures {
  const on = (level: Level) =>
    onOneFloor(loadRoom('packing-room-v1', ROOMS_DIR, level), loadRoom('clock-tower', ROOMS_DIR, level));
  return { easy: on('easy'), normal: on('normal'), hard: on('hard') };
}

/** Six players in the Clock Tower, and everything that is sent from its map on. */
async function inTower(level: Level) {
  const family = await FamilyGame.start(running, adventuresOf(), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  const seen = watchPhones(family, level);
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('clock-tower', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, seen, opened, play };
}

/**
 * What only the order of the messages of all screens can say: the places of the digits that a phone gets before any phone has
 * got the message about the running tower, and at which times of the big clock a phone shows a clue.
 */
function watchPhones(family: FamilyGame, level: Level) {
  const earlyDigits = new Set<number>();
  const cluesAt: { clue: Clue; before: string | null; after: string | null | undefined }[] = [];
  let isRunning = false;
  let time: string | null = null;
  family.tv.socket.on('message', (data) => {
    const message = JSON.parse(String(data)) as ServerMessage;
    if (message.t !== 'tvView' || message.scene === 'map') return;
    time = message.objects.find(({ id }) => id === 'bigClock')?.sign ?? null;
    for (const seen of cluesAt) if (seen.after === undefined) seen.after = time;
  });
  for (const { socket } of family.phones.values()) {
    socket.on('message', (data) => {
      const message = JSON.parse(String(data)) as ServerMessage;
      if (message.t !== 'phoneView') return;
      if (JSON.stringify(message.toast).includes(RUNNING)) isRunning = true;
      if (message.closeUp?.digit && !isRunning) earlyDigits.add(message.closeUp.digit.place);
      const closeUp = JSON.stringify(message.closeUp);
      const clue = CLUES_OF[level].find(({ parts }) => parts.some((part) => closeUp.includes(part)));
      if (clue) cluesAt.push({ clue, before: time, after: undefined });
    });
  }
  return { earlyDigits, cluesAt };
}

describe('the Clock Tower after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed after wrong times and tells no secrets: %s',
    async (level) => {
      const { family, frames, seen, opened, play } = await inTower(level);
      expect(opened).toMatchObject({ room: { id: 'clock-tower', cols: 14, rows: 10, tileWidth: 72 } });
      const looks = opened.objects
        .filter(({ look }) => /Clock$/.test(look))
        .map(({ id, look }) => [id, look]);
      expect(looks).toEqual([['bigClock', 'bigClock'], ...SMALL_CLOCKS.map((id) => [id, 'smallClock'])]);
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual([]);

      new Solver(play).solve({ mistake: true });
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: {
          pl: 'Wieża bije! Tylko Mikołaj jeszcze śpi.',
          en: 'The tower strikes! Only Santa is still asleep.',
        },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual(['door', 'crank']);
      expect(end.objects.flatMap(({ sign }) => sign ?? [])).toEqual([
        LAST_TIME[level],
        ...RIGHT_TIMES[level],
      ]);

      checkTv(frames.tv, play, level);
      checkPhones(frames, play, level);
      expect([...seen.earlyDigits].sort()).toEqual([1, 2]);
      // The TV may get the picture of the same moment a little earlier or later than the phone.
      expect(new Set(seen.cluesAt.map(({ clue }) => clue)).size).toBe(3);
      for (const { clue, before, after } of seen.cluesAt) expect([before, after]).toContain(clue.time);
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
  expect(flags).toEqual(expect.arrayContaining(['towerOn', 'bigClockNight', 'workshopDay']));
  // With quotes, because the flags of the clocks begin with their ids.
  const quoted = [...new Set([...flags, 'doorOpen'])].map((flag) => `"${flag}"`);
  return [codeIn(room), ...quoted, 'signWhen', 'openWhen', 'setFlag'];
}

function checkTv(tv: readonly string[], play: RecordedPlay, level: Level): void {
  const names = play.room.objects.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  expect(names).toHaveLength(22);
  const messages = [
    ...['Tik-tak', 'Tick-tock', 'zadzwoni', 'will ring', 'Zgrzyt', 'Crunch', 'o złej porze', 'wrong time'],
    ...['Bim-bam', 'Ding-dong', 'Wieża działa', 'tower is running', 'Wielki zegar stoi', 'has stopped'],
  ];
  expect(tv.length).toBeGreaterThan(100);
  const all = tv.join('\n');
  const clues = CLUES_OF[level].flatMap(({ parts }) => parts);
  for (const secret of [...secretsOf(play), ...messages, ...clues, ...names, '"keypad"']) {
    expect(all).not.toContain(secret);
  }
  expect(all).not.toMatch(/"digit":\{/);

  // The wrong attempt at the crank changes nothing, and the right one only the crank.
  const attempts = play.steps.flatMap(({ by, game }, i) => {
    if (by === null) return [];
    const toast = game.toasts[by.elf];
    // An older message stays there while the elf does something else.
    if (typeof toast?.text !== 'object' || toast === play.steps[i - 1]?.game.toasts[by.elf]) return [];
    const { pl } = toast.text;
    return pl === WRONG[level] || pl === RUNNING ? [{ pl, i }] : [];
  });
  expect(attempts.map(({ pl }) => pl)).toEqual([WRONG[level], RUNNING]);
  const played = play.steps.map(({ game }) => pictureOf(roomNow(play.room, game).objects));
  const [wrong, right] = attempts.map(({ i }) => [played[i - 1], played[i]]);
  expect(wrong?.[1]).toBe(wrong?.[0]);
  expect(right?.[1]).toBe(`${right?.[0]},crank`);

  // Only the wrong attempt is a mistake, and the TV gets the count with the view after it.
  const grows = play.steps.flatMap(({ game }, i) =>
    game.mistakes > (play.steps[i - 1]?.game.mistakes ?? 0) ? [i] : [],
  );
  expect(grows).toEqual([attempts[0]?.i]);
  expect(play.steps.at(-1)?.game.mistakes).toBe(1);
  const counts = countsIn(tv);
  expect(counts.filter((count, i) => count !== counts[i - 1])).toEqual([0, 1]);

  // The TV shows one change after the other, and nothing that did not happen.
  const start = CLOCKS.map(() => 'stopped').join();
  expect(withoutRepeated(picturesIn(tv))).toEqual(withoutRepeated([start, ...played]));
}

const withoutRepeated = (pictures: readonly string[]): string[] =>
  pictures.filter((picture, i) => picture !== pictures[i - 1]);

/** What the four clocks show, and what is open. */
function pictureOf(
  objects: readonly { id: string; sign?: string; open?: boolean; isOpen?: boolean }[],
): string {
  const times = CLOCKS.map((clock) => objects.find(({ id }) => id === clock)?.sign ?? 'stopped');
  const opened = objects.flatMap(({ id, open, isOpen }) => (open === true || isOpen === true ? [id] : []));
  // The crank last, because it is the only one that opens before the door.
  return [...times, ...opened.sort()].join();
}

/** The count of mistakes in every view of the open room. */
function countsIn(tv: readonly string[]): number[] {
  return tv.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && message.scene === 'room' ? [message.mistakes] : [];
  });
}

/** Of every view of the room. All the rest that the TV gets is always the same. */
function picturesIn(tv: readonly string[]): string[] {
  const views = tv.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    return message.t === 'tvView' && message.scene === 'room' ? [message] : [];
  });
  const [first] = views;
  /** All that the TV gets, without what may change: the elves, the time, the count, the clocks and what is open. */
  const fixed = ({ players, objects, elapsedMs, mistakes, ...rest }: (typeof views)[number]): unknown => ({
    ...{ ...rest, hasTime: elapsedMs >= 0, hasCount: mistakes >= 0 },
    players: players.map(({ tile, looking, ...player }) => ({
      ...{ ...player, isOnFloor: tile !== undefined, hasLooking: typeof looking === 'boolean' },
    })),
    // Their other fields are checked below, by name.
    objects: objects.map(({ id, look, tiles }) => ({ id, look, tiles })),
  });
  return views.map((view) => {
    expect(fixed(view)).toEqual(first && fixed(first));
    for (const object of view.objects) {
      const hasTime = /Clock$/.test(object.look) && object.sign !== undefined;
      expect(Object.keys(object).sort()).toEqual([
        ...['id', 'look', 'open'],
        ...(hasTime ? ['sign'] : []),
        'tiles',
      ]);
    }
    return pictureOf(view.objects);
  });
}

function checkPhones({ phones }: Frames, play: RecordedPlay, level: Level): void {
  const length = codeIn(play.room).length;
  const places = new Set<number>();
  const clues = CLUES_OF[level].flatMap(({ parts, reader }) => parts.map((part) => [part, reader] as const));
  for (const [elf, sent] of phones) {
    // Who only walks somewhere and looks once gets no more than the map, the pad and three views.
    expect(sent.length, elf).toBeGreaterThan(3);
    const all = sent.join('\n');
    for (const secret of secretsOf(play)) expect(all, elf).not.toContain(secret);
    for (const raw of sent) {
      const message = JSON.parse(raw) as ServerMessage;
      if (message.t !== 'phoneView') continue;
      // Only while the elf looks at it.
      const { closeUp, ...rest } = message;
      const outside = JSON.stringify(rest);
      for (const [clue] of clues) expect(outside, elf).not.toContain(clue);
      expect(outside, elf).not.toMatch(/"digit":\{/);
      if (closeUp?.digit) places.add(closeUp.digit.place);
    }
    for (const [clue, reader] of clues) {
      if (elf !== reader) expect(all, elf).not.toContain(clue);
    }
  }
  const sentTo = (elf: ElfId): string => phones.find(([one]) => one === elf)?.[1].join('\n') ?? '';
  for (const [clue, reader] of clues) expect(sentTo(reader), clue).toContain(clue);
  expect([...places].sort()).toEqual(Array.from({ length }, (_, i) => i + 1));
  // One player hears about the wrong times, and one about the right ones.
  for (const message of [WRONG[level], RUNNING]) {
    expect(
      ELF_IDS.filter((elf) => sentTo(elf).includes(message)),
      message,
    ).toHaveLength(1);
  }
}

/** The title and the first line in Polish. */
type Card = readonly [title: string, line: string];

describe('an open close-up in the Clock Tower', () => {
  it.each<{ id: string; reader: ElfId; time: ClockSign; dark: Card; seen: Card; others: Card }>([
    {
      ...{ id: 'runes', reader: 'runeReader', time: 'moon' },
      dark: ['Ciemna tablica', 'Te runy świecą tylko przy księżycu.'],
      seen: ['Świecące runy', '„Kuchnia wstaje.'],
      others: ['Świecące runy', 'Runy przeczyta tylko Niebieski, czyli Tłumacz run.'],
    },
    {
      ...{ id: 'shelf', reader: 'keenEar', time: 'bell' },
      dark: ['Kukułka śpi', 'Obudzi ją dopiero dzwonek.'],
      seen: ['Kukułka szepcze', '„Kuku! W dzień nie wstaje nikt,'],
      others: ['Kukułka szepcze', 'Szepcze bardzo cicho. Usłyszy ją tylko Fioletowy, czyli Słuch.'],
    },
    {
      ...{ id: 'table', reader: 'uvTorch', time: 'star' },
      dark: ['Pusta kartka', 'Ten atrament czeka na gwiazdę.'],
      seen: ['Świecąca kartka', '„Warsztat nie wstaje wieczorem.”'],
      others: ['Blada kartka', 'Coś na niej świeci. Przeczyta to tylko Zielony, czyli Latarka UV.'],
    },
    {
      ...{ id: 'shaft', reader: 'tiny', time: 'sun' },
      dark: ['Ciemny szyb', 'Zagląda tu tylko słońce.'],
      seen: ['W szybie', 'Słońce świeci na małą cyfrę'],
      others: ['Za wąsko', 'Słońce coś tam oświetla. Wciśnie się tam tylko Żółty, czyli Mały.'],
    },
  ])(
    'changes when somebody else moves the big clock: $id',
    async ({ id, reader, time, dark, seen, others }) => {
      const { family, frames, play } = await inTower('normal');
      const useFrom = (object: string) => play.room.objects.find((one) => one.id === object)?.useFrom ?? [];
      /** What was played since the last call. */
      const replayed = async (): Promise<void> => {
        await family.replay(frames, play);
        play.steps.length = 0;
      };
      const lookers = [reader, 'handyman'] as const;
      const sentTo = (elf: ElfId): readonly string[] => frames.phones.find(([one]) => one === elf)?.[1] ?? [];
      const viewsOf = (elf: ElfId, from = 0) =>
        sentTo(elf)
          .slice(from)
          .flatMap((raw) => {
            const message = JSON.parse(raw) as ServerMessage;
            return message.t === 'phoneView' ? [message] : [];
          });
      const cardOf = (elf: ElfId): unknown => {
        const closeUp = viewsOf(elf).at(-1)?.closeUp;
        return closeUp && [closeUp.title.pl, closeUp.lines[0]?.text.pl];
      };

      for (const elf of lookers) {
        play.walk(elf, useFrom(id));
        play.act(elf, { t: 'inspect' });
      }
      play.walk('strongman', useFrom('bigClock'));
      await replayed();
      await vi.waitFor(() => expect(lookers.map(cardOf)).toEqual([dark, dark]));
      const from = lookers.map((elf) => sentTo(elf).length);

      // From a stopped clock through all four times, and one more, so that the right time always goes away again.
      for (const now of [...CLOCK_SIGNS, CLOCK_SIGNS[0]]) {
        play.press('strongman');
        await replayed();
        const cards = now === time ? [seen, others] : [dark, dark];
        await vi.waitFor(() => expect(lookers.map(cardOf), now).toEqual(cards));
      }
      // They did nothing for it and got no message.
      for (const [i, elf] of lookers.entries()) {
        const views = viewsOf(elf, from[i]);
        expect(views.length).toBeGreaterThan(1);
        expect(views.flatMap(({ toast }) => toast ?? [])).toEqual([]);
      }
    },
    20_000,
  );
});
