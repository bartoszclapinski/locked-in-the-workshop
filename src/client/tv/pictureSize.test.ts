import { describe, expect, test } from 'vitest';
import { pictureLimit, pictureSize, settledSize } from './pictureSize';

const size = (width: number, height: number): { width: number; height: number } => ({ width, height });

describe('size of the drawing', () => {
  test.each([
    { window: size(1280, 720), ratio: 1, drawing: size(1280, 720), in4K: size(1280, 720) },
    { window: size(1920, 1080), ratio: 1, drawing: size(1920, 1080), in4K: size(1920, 1080) },
    { window: size(1536, 864), ratio: 1.25, drawing: size(1920, 1080), in4K: size(1920, 1080) },
    { window: size(1920, 1080), ratio: 2, drawing: size(1920, 1080), in4K: size(3840, 2160) },
    { window: size(2560, 1440), ratio: 1, drawing: size(1920, 1080), in4K: size(2560, 1440) },
    { window: size(3840, 2160), ratio: 1, drawing: size(1920, 1080), in4K: size(3840, 2160) },
    { window: size(2560, 1440), ratio: 2, drawing: size(1920, 1080), in4K: size(3840, 2160) },
    { window: size(1920, 1200), ratio: 1, drawing: size(1920, 1080), in4K: size(1920, 1080) },
    { window: size(1000, 1000), ratio: 1, drawing: size(1280, 720), in4K: size(1280, 720) },
    { window: size(1366, 768), ratio: 1, drawing: size(1365, 768), in4K: size(1365, 768) },
    { window: size(0, 0), ratio: 1, drawing: size(1280, 720), in4K: size(1280, 720) },
  ])('$window.width×$window.height at $ratio', ({ window, ratio, drawing, in4K }) => {
    expect(pictureSize(window, ratio, pictureLimit(''))).toEqual(drawing);
    expect(pictureSize(window, ratio, pictureLimit('?picture=2160'))).toEqual(in4K);
  });
});

describe('limit from the address', () => {
  test.each([
    { search: '?picture=2160', drawing: size(3840, 2160) },
    { search: '?picture=1080', drawing: size(1920, 1080) },
    { search: '?picture=720', drawing: size(1280, 720) },
    { search: '?picture=abc', drawing: size(1920, 1080) },
    { search: '?picture=4k', drawing: size(1920, 1080) },
    { search: '?picture=', drawing: size(1920, 1080) },
    { search: '', drawing: size(1920, 1080) },
  ])('"$search" in a 4K window', ({ search, drawing }) => {
    expect(pictureSize(size(3840, 2160), 1, pictureLimit(search))).toEqual(drawing);
  });

  test('never enlarges the drawing', () => {
    expect(pictureSize(size(1600, 900), 1, pictureLimit('?picture=2160'))).toEqual(size(1600, 900));
  });
});

describe('settled size', () => {
  const hd = size(1280, 720);
  const fullHd = size(1920, 1080);

  test('waits for two equal readings', () => {
    expect(settledSize(hd, fullHd, hd)).toBeNull();
    expect(settledSize(fullHd, { ...fullHd }, hd)).toEqual(fullHd);
  });

  test('changes nothing when the drawing has this size already', () => {
    expect(settledSize(fullHd, fullHd, { ...fullHd })).toBeNull();
  });
});
