import { afterEach, describe, expect, it } from 'vitest';
import { Solver } from '../../content/rooms/testReindeerStable';
import { itemOf, itemOn } from '../shared/game/items';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import { BUCKET_LOOKS } from '../shared/rooms/items';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame, type Frames } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll, familyRooms } from './testServer';

// The Reindeer Stable over real connections: what may be seen on which screen.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** Who may see which digits of the code. */
const DIGITS_OF: Record<ElfId, readonly number[]> = {
  ...{ keenEar: [1], uvTorch: [2], tiny: [3], strongman: [4], handyman: [5], runeReader: [] },
};

/** A part of each clue in both languages, and who may read it. */
const CLUES_OF: Record<Level, readonly (readonly [string, ElfId])[]> = {
  easy: [
    ...bothOf('„Siano.”', '“Hay.”', 'uvTorch'),
    ...bothOf('„Księżyc: żołędzie.”', '“Moon: acorns.”', 'handyman'),
    ...bothOf('Najpierw je Dzwonek', 'First the Bell eats', 'runeReader'),
    ...bothOf('Znowu muszę czekać', 'Again I have to wait', 'keenEar'),
  ],
  normal: [
    ...bothOf('„Siano i jabłka.”', '“Hay and apples.”', 'uvTorch'),
    ...bothOf('żołędzie i cukier', 'acorns and sugar', 'handyman'),
    ...bothOf('zaraz po Dzwonku', 'right after the Bell', 'runeReader'),
    ...bothOf('Znowu muszę czekać', 'Again I have to wait', 'keenEar'),
  ],
  hard: [
    ...bothOf('„Siano i jabłka.”', '“Hay and apples.”', 'uvTorch'),
    ...bothOf('żołędzie i cukier', 'acorns and sugar', 'handyman'),
    ...bothOf('nie jest pierwsza ani trzecia', 'neither the first nor the third', 'runeReader'),
    ...bothOf('zawsze je przede mną', 'always eats before me', 'keenEar'),
  ],
};
const CLUES_ON_EVERY_LEVEL = [
  ...bothOf('ogryzione marchewki', 'nibbled carrots', 'tiny'),
  ...bothOf('Rudolf je tylko mech', 'Rudolph eats only moss', 'strongman'),
];

function bothOf(pl: string, en: string, elf: ElfId): (readonly [string, ElfId])[] {
  return [
    [pl, elf],
    [en, elf],
  ];
}

describe('the Reindeer Stable after the Packing Room', () => {
  it.each(LEVELS)(
    'is completed and tells no secrets: %s',
    async (level) => {
      const adventures = familyRooms('packing-room-v1', 'reindeer-stable');
      const family = await FamilyGame.start(running, adventures, level);
      await family.leavePackingRoom();

      const frames = family.frames();
      send(family.host, { t: 'nextRoom' });
      await receiveMap(family.tv);
      const opened = await family.nextRoom();
      expect(opened.room).toEqual({
        ...{ id: 'reindeer-stable', cols: 14, rows: 10, tileWidth: 72 },
        ...{ number: 2, name: { pl: 'Stajnia reniferów', en: 'Reindeer Stable' } },
      });
      expect(opened.items).toHaveLength({ easy: 4, normal: 6, hard: 7 }[level]);
      expect(opened.objects.flatMap(({ sign }) => sign ?? [])).toEqual(['star', 'moon', 'bell', 'nose']);

      const play = new RecordedPlay(loadRoom('reindeer-stable', ROOMS_DIR, level), ELF_IDS, TEST_SEED);
      new Solver(play).solve();
      await family.replay(frames, play);
      const end = await family.roomDone();
      expect(end).toMatchObject({
        title: { pl: 'Renifery najedzone!', en: 'The reindeer are full!' },
        ...{ hasNextRoom: false, ending: null },
      });
      expect(end.objects.filter(({ open }) => open).map(({ id }) => id)).toEqual([
        ...['star', 'moon', 'bell', 'rudolf', 'door'],
      ]);

      checkSecrets(frames, play, level);
    },
    60_000,
  );
});

/** What was sent in the stable; `play` knows who carried what and who stood on what. */
function checkSecrets(frames: Frames, play: RecordedPlay, level: Level): void {
  const { room, steps } = play;
  const code = codeIn(room);
  const clues = [...CLUES_OF[level], ...CLUES_ON_EVERY_LEVEL];
  const onServer = [
    ...room.items.map(({ id }) => `"${id}"`),
    ...[code, 'bellFed', 'starFed', 'moonFed', 'gateOpen', 'rudolfFed'],
    ...['waitsFor', 'takesWhen', 'tooEarly', 'waits"', 'completeFlag', 'openWhen'],
  ];
  const names = room.items.map(({ name }) => name);

  expect(frames.tv.length).toBeGreaterThan(300);
  const onScreen = frames.tv.join('\n');
  for (const secret of [...onServer, ...clues.map(([clue]) => clue)]) expect(onScreen).not.toContain(secret);
  for (const { pl, en } of names) {
    expect(onScreen).not.toContain(pl);
    expect(onScreen).not.toContain(en);
  }
  expect(onScreen).not.toMatch(/"digit":\{/);
  expect(onScreen).not.toContain('"keypad"');

  for (const [elf, sent] of frames.phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
    const all = sent.join('\n');
    for (const secret of [...onServer, ...BUCKET_LOOKS]) expect(all, elf).not.toContain(secret);

    const met = new Set(
      steps.flatMap(({ game }) => {
        const tile = game.tiles[elf];
        const seen = [itemOf(game, room, elf), tile === undefined ? null : itemOn(game, room, tile)];
        return seen.flatMap((item) => item?.name.pl ?? []);
      }),
    );
    for (const { pl, en } of names) {
      for (const name of [pl, en]) expect(all.includes(`"${name}"`), `${elf}, ${name}`).toBe(met.has(pl));
    }

    const places = [...all.matchAll(/"digit":\{[^}]*"place":(\d)/g)].map(([, place]) => Number(place));
    const own = DIGITS_OF[elf].filter((place) => place <= code.length);
    expect([...new Set(places)], elf).toEqual(own);
    for (const [clue, reader] of clues) expect(all.includes(clue), `${elf}, ${clue}`).toBe(elf === reader);
  }
}
