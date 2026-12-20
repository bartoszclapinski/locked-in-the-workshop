import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Which font the TV has is remembered in the module, so every test gets a fresh one. */
const fresh = () => import('./fonts');
let fonts: Awaited<ReturnType<typeof fresh>>;

beforeEach(async () => {
  vi.resetModules();
  fonts = await fresh();
});

describe('the font of the TV', () => {
  it('is Fredoka for bold texts and Rubik for the others', () => {
    expect(fonts.textFont(true)).toEqual({ family: 'Fredoka, Rubik, system-ui, sans-serif', weight: '600' });
    expect(fonts.textFont(false)).toEqual({ family: 'Rubik, system-ui, sans-serif', weight: '400' });
  });

  it('is the same on a canvas', () => {
    expect(fonts.canvasFont(24, false)).toBe('400 24px Rubik, system-ui, sans-serif');
    expect(fonts.canvasFont(46, true)).toBe('600 46px Fredoka, Rubik, system-ui, sans-serif');
  });

  it('never names the own fonts after useDeviceFont, so a late one changes nothing', () => {
    fonts.useDeviceFont();
    expect(fonts.canvasFont(24, false)).toBe('400 24px system-ui, sans-serif');
    expect(fonts.canvasFont(24, true)).toBe('700 24px system-ui, sans-serif');
  });
});

describe('loadOwnFonts', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const LIMIT = 3000;
  const face = {} as FontFace;
  const after = (ms: number, faces: FontFace[]) =>
    new Promise<FontFace[]>((resolve) => setTimeout(() => resolve(faces), ms));

  /** The answer, or `null` as long as there is none. */
  function answerOf(load: (font: string) => Promise<FontFace[]>): { value: boolean | null } {
    const answer: { value: boolean | null } = { value: null };
    void fonts.loadOwnFonts({ load }, LIMIT).then((value) => (answer.value = value));
    return answer;
  }

  it('asks for both fonts and waits for both', async () => {
    const asked: string[] = [];
    const answer = answerOf((font) => {
      asked.push(font);
      return after(asked.length * 1000, [face]);
    });
    expect(asked).toEqual(['600 24px Fredoka', '400 24px Rubik']);
    await vi.advanceTimersByTimeAsync(1999);
    expect(answer.value).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(answer.value).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is false at once when one of them fails', async () => {
    const answer = answerOf((font) =>
      font.includes('Rubik') ? Promise.reject(new Error('no file')) : after(0, [face]),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(answer.value).toBe(false);
  });

  it('is false when the page does not know one of them', async () => {
    const answer = answerOf((font) => after(0, font.includes('Fredoka') ? [] : [face]));
    await vi.advanceTimersByTimeAsync(0);
    expect(answer.value).toBe(false);
  });

  it('is false after the limit, also when the fonts come later', async () => {
    const answer = answerOf(() => after(5000, [face]));
    await vi.advanceTimersByTimeAsync(LIMIT - 1);
    expect(answer.value).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(answer.value).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(answer.value).toBe(false);
  });
});

describe('textPadding', () => {
  it.each([
    [24, 4],
    [30, 4],
    [46, 6],
    [60, 8],
    [88, 12],
  ])('leaves space for the dot of the Ż: %i px', (size, top) => {
    expect(fonts.textPadding('Żółw', size)).toEqual({ top, left: 0 });
  });

  it('leaves space for the hook of a j at the beginning', () => {
    expect(fonts.textPadding('jaś', 24)).toEqual({ top: 4, left: 4 });
    expect(fonts.textPadding('Maja', 24)).toEqual({ top: 4, left: 0 });
  });
});
