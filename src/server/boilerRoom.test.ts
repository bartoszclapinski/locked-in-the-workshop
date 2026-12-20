import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testBoilerRoom';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receive, receiveMap, send } from './testPlayers';
import { closeAll, familyRooms } from './testServer';

// The Boiler Room over real connections: what may be seen on which screen, and a phone that is lost in the dark.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const RADIUS: Record<Level, number> = { easy: 3, normal: 2.5, hard: 2 };

/** Who may see which digits of the code. */
const DIGITS_OF: Record<ElfId, readonly number[]> = {
  ...{ tiny: [1], strongman: [2], keenEar: [3], runeReader: [4], handyman: [5], uvTorch: [] },
};

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('Otwórz Słońce i Kroplę', 'Open the Sun and the Drop', 'runeReader'),
    ...bothOf('Otwórz Księżyc', 'Open the Moon', 'keenEar'),
    ...bothOf('Gwiazda i Serce mają być', 'The Star and the Heart must be', 'uvTorch'),
  ],
  normal: [
    ...bothOf('zawsze tak samo jak Słońce', 'always the same as the Sun', 'runeReader'),
    ...bothOf('Otwórz Słońce', 'Open the Sun', 'keenEar'),
    ...bothOf('nigdy oba', 'never both', 'uvTorch'),
  ],
  hard: [
    ...bothOf('Słońce albo Serce', 'The Sun or the Heart', 'runeReader'),
    ...bothOf('Kropla tak samo jak', 'The Drop the same as', 'keenEar'),
    ...bothOf('dokładnie 3 zawory', 'Exactly 3 valves', 'uvTorch'),
  ],
};
const CLUES_ON_EVERY_LEVEL = bothOf('Uszczelka jest dziurawa', 'The seal has a hole', 'handyman');

function bothOf(pl: string, en: string, elf: ElfId): (readonly [string, ElfId])[] {
  return [
    [pl, elf],
    [en, elf],
  ];
}

/** Six players in the Boiler Room, and everything that is sent from its map on. */
async function inBoilerRoom(level: Level) {
  const family = await FamilyGame.start(running, familyRooms('packing-room-v1', 'boiler-room'), level);
  await family.leavePackingRoom();
  const frames = family.frames();
  send(family.host, { t: 'nextRoom' });
  await receiveMap(family.tv);
  const opened = await family.nextRoom();
  const play = new RecordedPlay(loadRoom('boiler-room', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  return { family, frames, opened, play };
}

describe('the Boiler Room after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed and tells no secrets: %s',
    async (level) => {
      const { family, frames, opened, play } = await inBoilerRoom(level);
      expect(opened).toMatchObject({
        room: { id: 'boiler-room', cols: 14, rows: 10, tileWidth: 72 },
        ...{ dark: true, items: [{ look: 'lantern', radius: RADIUS[level] }] },
      });
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual([
        ...['star', 'moon', 'heart', 'sun', 'drop'],
      ]);

      new Solver(play).solve();
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: { pl: 'Para bucha, kotłownia działa!', en: 'Full steam, the boiler is running!' },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end).not.toHaveProperty('dark');
      expect(end.items[0]).not.toHaveProperty('radius');
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual([
        ...['boiler', 'door', 'moon', 'sun', 'drop'],
      ]);

      checkSecrets(frames, play, level);
    },
    60_000,
  );

  it('still has its light when the phone of the carrier is lost, and another elf takes it', async () => {
    const { family, frames, play } = await inBoilerRoom('normal');
    const { tv } = family;
    const solver = new Solver(play);
    const far = { x: 10, y: 4 };
    solver.takeLantern('tiny');
    solver.goTo('tiny', [far]);
    await family.replay(frames, play);

    family.phoneOf('tiny').socket.close();
    const lost = await receive(tv, 'tvView', ({ players }) => players.some(({ connected }) => !connected));
    expect(lost).toMatchObject({ dark: true, items: [{ at: { tile: far }, radius: 2.5 }] });

    play.lose('tiny');
    const before = play.steps.length;
    solver.takeLantern('handyman');
    for (const { by } of play.steps.slice(before)) {
      if (by) send(family.phoneOf(by.elf), by.action);
    }
    const taken = await receive(tv, 'tvView', ({ items }) => items.some(({ at }) => 'elf' in at));
    expect(taken).toMatchObject({ dark: true, items: [{ at: { elf: 'handyman' }, radius: 2.5 }] });
  }, 20_000);
});

/** What was sent in the Boiler Room. */
function checkSecrets(frames: Frames, { room }: RecordedPlay, level: Level): void {
  const code = codeIn(room);
  const clues = [...CLUES_OF[level], ...CLUES_ON_EVERY_LEVEL];
  const onServer = [
    ...['"lamp"', code, 'starOpen', 'moonOpen', 'heartOpen', 'sunOpen', 'dropOpen', 'steamOn', 'doorOpen'],
    ...['darkUntil', 'openWhen', 'clearFlag', 'setFlag', 'without'],
  ];
  const namesOf = (named: readonly { readonly name: { pl: string; en: string } | null }[]): string[] =>
    named.flatMap(({ name }) => (name ? [`"${name.pl}"`, `"${name.en}"`] : []));
  const names = [...namesOf(room.objects), ...namesOf(room.items)];
  expect(names).toHaveLength(22);

  expect(frames.tv.length).toBeGreaterThan(300);
  const onScreen = frames.tv.join('\n');
  for (const secret of [...onServer, ...clues.map(([clue]) => clue), ...names]) {
    expect(onScreen).not.toContain(secret);
  }
  expect(onScreen).not.toMatch(/"digit":\{/);
  expect(onScreen).not.toContain('"keypad"');

  let inDark = 0;
  for (const [elf, sent] of frames.phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
    const all = sent.join('\n');
    for (const secret of [...onServer, 'radius', '"lantern"']) expect(all, elf).not.toContain(secret);

    for (const raw of sent) {
      const message = JSON.parse(raw) as ServerMessage;
      if (message.t !== 'phoneView') continue;
      const { closeUp, ...rest } = message;
      // Only while the elf looks at it.
      const outside = JSON.stringify(rest);
      for (const [clue] of clues) expect(outside, elf).not.toContain(clue);
      if (!message.inDark) continue;
      inDark++;
      expect(closeUp, elf).toBeNull();
      for (const name of names) expect(outside, elf).not.toContain(name);
    }

    const places = [...all.matchAll(/"digit":\{[^}]*"place":(\d)/g)].map(([, place]) => Number(place));
    const own = DIGITS_OF[elf].filter((place) => place <= code.length);
    expect([...new Set(places)], elf).toEqual(own);
    for (const [clue, reader] of clues) expect(all.includes(clue), `${elf}, ${clue}`).toBe(elf === reader);
  }
  expect(inDark).toBeGreaterThan(20);
}
