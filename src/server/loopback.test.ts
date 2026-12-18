import { describe, expect, it } from 'vitest';
import { isLoopback, rootRedirectTarget } from './loopback';

describe('loopback', () => {
  it.each(['127.0.0.1', '127.5.5.5', '::1', '::ffff:127.0.0.1'])('%s is the laptop → /tv/', (addr) => {
    expect(isLoopback(addr)).toBe(true);
    expect(rootRedirectTarget(addr)).toBe('/tv/');
  });

  it.each(['192.168.1.20', '::ffff:192.168.1.20', 'fe80::1', '10.0.0.127', undefined])(
    '%s is another device → /phone/',
    (addr) => {
      expect(isLoopback(addr)).toBe(false);
      expect(rootRedirectTarget(addr)).toBe('/phone/');
    },
  );
});
