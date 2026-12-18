import { describe, expect, it } from 'vitest';
import { buildJoinUrl } from './joinUrl';

describe('buildJoinUrl', () => {
  it.each([
    ['MRÓZ', 'http://192.168.1.20:3000/phone/?room=MROZ'],
    ['IGŁA', 'http://192.168.1.20:3000/phone/?room=IGLA'],
  ])('%s → %s', (room, url) => {
    expect(buildJoinUrl('192.168.1.20', 3000, room)).toBe(url);
  });

  it('is null without a network address', () => {
    expect(buildJoinUrl(null, 3000, 'MRÓZ')).toBeNull();
  });
});
