import { describe, expect, it } from 'vitest';
import { canvasFont, textFont } from './fonts';

describe('the font of the TV', () => {
  it('has two weights', () => {
    expect(textFont(true)).toEqual({ family: 'system-ui, sans-serif', weight: '700' });
    expect(textFont(false)).toEqual({ family: 'system-ui, sans-serif', weight: '400' });
  });

  it('is the same on a canvas', () => {
    expect(canvasFont(24, false)).toBe('400 24px system-ui, sans-serif');
    expect(canvasFont(46, true)).toBe('700 46px system-ui, sans-serif');
  });
});
