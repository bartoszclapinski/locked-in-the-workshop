import { describe, expect, it } from 'vitest';
import { TEST_PLACE } from '../../shared/game/testTvInfo';
import data from '../../../content/rooms/packing-room-v1.json';
import type { TvPlayer } from '../../shared/game/tvView';
import { ELF_IDS } from '../../shared/lobby/elves';
import { parseRoom } from '../../shared/rooms/room';
import { DOT_RADIUS, MAX_TEXT_WIDTH, doneLayout, type DoneLayout } from './doneLayout';
import { doneView } from './doneView';

/** Every letter has this part of the size of the font; at most 0.58 was measured with the real ones. */
const letters =
  (part: number) =>
  (text: string, size: number): number =>
    text.length * size * part;

const [title] = parseRoom('packing-room-v1', data).objects.flatMap(({ rules }) =>
  rules.flatMap(({ effects }) =>
    effects.flatMap((effect) => (effect.type === 'completeRoom' ? [effect.title] : [])),
  ),
);
if (!title) throw new Error('the room has no end');

/** The longest name the server gives. */
const HOST = 'WWWWWWWWWWWW 2';

/** Where the room is in the adventure; alone, unless the test says something else. */
interface Place {
  readonly hasNextRoom: boolean;
  readonly totalSeconds: number | null;
  readonly saved?: true;
}
const ALONE: Place = { hasNextRoom: false, totalSeconds: null };

function view(count: number, language: 'pl' | 'en', hostId: string | null = 'p1', place: Place = ALONE) {
  const players = ELF_IDS.slice(0, count).map((elf, i): TvPlayer => ({
    id: `p${i + 1}`,
    name: HOST,
    elf,
    connected: true,
    tile: null,
    looking: false,
  }));
  const room = { id: 'test-room', cols: 8, rows: 7, tileWidth: 96, ...TEST_PLACE };
  const parts = {
    room,
    players,
    objects: [],
    plates: [],
    items: [],
    title: title ?? { pl: '', en: '' },
    seconds: 5999,
  };
  const done = doneView({ scene: 'roomDone', ...parts, hostId, ...place, ending: null }, language);
  if (!done) throw new Error('no card');
  return done;
}

function expectFits({ card, texts, dots }: DoneLayout, part: number): void {
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(1280);
  expect(card.y + card.height).toBeLessThanOrEqual(720);
  const rows = [
    ...texts.map(({ text, size, centerY }) => ({
      width: letters(part)(text, size),
      top: centerY - size / 2,
      bottom: centerY + size / 2,
    })),
    ...dots.slice(0, 1).map(({ y }) => ({ width: 0, top: y - DOT_RADIUS, bottom: y + DOT_RADIUS })),
  ].sort((a, b) => a.top - b.top);
  rows.forEach(({ width, top, bottom }, i) => {
    expect(width).toBeLessThanOrEqual(card.width);
    expect(top).toBeGreaterThan(card.y);
    expect(bottom).toBeLessThan(card.y + card.height);
    expect(bottom).toBeLessThan(rows[i + 1]?.top ?? Infinity);
  });
  for (const { size } of texts) expect(size).toBeGreaterThanOrEqual(24);
  dots.forEach(({ x }, i) => {
    expect(x - DOT_RADIUS).toBeGreaterThan(card.x);
    expect(x + DOT_RADIUS).toBeLessThan(Math.min(card.x + card.width, (dots[i + 1]?.x ?? 9999) - DOT_RADIUS));
  });
}

describe('the card at the end', () => {
  it.each([
    [2, 'pl'],
    [6, 'pl'],
    [2, 'en'],
    [6, 'en'],
  ] as const)('fits with %i elves in %s, with the longest name', (count, language) => {
    const layout = doneLayout(view(count, language), letters(0.6));
    expect(layout.texts.map(({ part }) => part)).toEqual(['heading', 'title', 'result', 'again']);
    expect(layout.texts[1]?.size).toBe(60);
    expect(layout.dots).toHaveLength(count);
    expectFits(layout, 0.6);
  });

  it.each(
    [2, 6].flatMap((count) =>
      (['pl', 'en'] as const).flatMap((language) =>
        [true, false].map((hasNextRoom) => ({ count, language, hasNextRoom })),
      ),
    ),
  )('fits with a total of over an hour: %o', ({ count, language, hasNextRoom }) => {
    const done = view(count, language, 'p1', { hasNextRoom, totalSeconds: 6000 });
    expect(done.total).toContain('100:00');
    const layout = doneLayout(done, letters(0.6));
    expect(layout.texts.map(({ part }) => part)).toEqual(['heading', 'title', 'result', 'total', 'again']);
    expect(layout.texts[1]?.size).toBe(60);
    expectFits(layout, 0.6);
  });

  it('fits between rooms without a total', () => {
    const layout = doneLayout(view(6, 'pl', 'p1', { hasNextRoom: true, totalSeconds: null }), letters(0.6));
    expect(layout.texts.map(({ part }) => part)).toEqual(['heading', 'title', 'result', 'again']);
    expectFits(layout, 0.6);
  });

  it.each([2, 6].flatMap((count) => (['pl', 'en'] as const).map((language) => ({ count, language }))))(
    'fits with everything, also that the game is saved, above who can go on: %o',
    ({ count, language }) => {
      const done = view(count, language, 'p1', { hasNextRoom: true, totalSeconds: 6000, saved: true });
      const layout = doneLayout(done, letters(0.6));
      expect(layout.texts.map(({ part }) => part)).toEqual([
        ...['heading', 'title', 'result', 'total', 'saved', 'again'],
      ]);
      const saved = layout.texts.find(({ part }) => part === 'saved');
      expect(saved?.text).toBe(done.saved);
      expect(saved?.centerY).toBeGreaterThan(layout.dots[0]?.y ?? Infinity);
      expect(layout.texts[1]?.size).toBe(60);
      expectFits(layout, 0.6);
    },
  );

  it('has the dots in the middle', () => {
    const { dots } = doneLayout(view(3, 'pl'), letters(0.6));
    expect(dots.map(({ x }) => x)).toEqual([610, 640, 670]);
  });

  it('is lower without the sentence about the host', () => {
    const layout = doneLayout(view(2, 'pl', null), letters(0.6));
    expect(layout.texts.map(({ part }) => part)).toEqual(['heading', 'title', 'result']);
    expect(layout.card.height).toBeLessThan(doneLayout(view(2, 'pl'), letters(0.6)).card.height);
    expectFits(layout, 0.6);
  });

  it('makes the title smaller when the letters are wide', () => {
    const layout = doneLayout(view(6, 'en'), letters(0.75));
    const size = layout.texts[1]?.size ?? 0;
    expect([52, 44]).toContain(size);
    expect(letters(0.75)(title.en, size)).toBeLessThanOrEqual(MAX_TEXT_WIDTH);
    expectFits(layout, 0.75);
  });
});
