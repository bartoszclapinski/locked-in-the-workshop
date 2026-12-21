import { describe, expect, it } from 'vitest';
import { parseConfig } from './config';
import { SAVES_DIR } from './saves';

describe('parseConfig', () => {
  it('defaults to dev mode on 0.0.0.0:3000', () => {
    expect(parseConfig([], {})).toEqual({
      prod: false,
      port: 3000,
      host: '0.0.0.0',
      lanIp: null,
      adventureDir: null,
      seatLimits: { lobbyMs: 60_000, gameMs: 600_000 },
      walkMs: 6000,
      seed: null,
      savesDir: SAVES_DIR,
      openBrowser: false,
    });
  });

  it('reads --prod', () => {
    expect(parseConfig(['--prod'], {}).prod).toBe(true);
  });

  it('opens the browser only with --prod, unless OPEN_BROWSER=0', () => {
    expect(parseConfig(['--prod'], {}).openBrowser).toBe(true);
    expect(parseConfig(['--prod'], { OPEN_BROWSER: '1' }).openBrowser).toBe(true);
    expect(parseConfig(['--prod'], { OPEN_BROWSER: '0' }).openBrowser).toBe(false);
    expect(parseConfig([], { OPEN_BROWSER: '1' }).openBrowser).toBe(false);
  });

  describe.each([[[]], [['--prod']]])('with the arguments %o', (argv) => {
    it.each(['', '2', 'yes', ' 0'])('rejects OPEN_BROWSER="%s" with a readable error', (value) => {
      expect(() => parseConfig(argv, { OPEN_BROWSER: value })).toThrow(
        `OPEN_BROWSER must be 0 or 1, got "${value}".`,
      );
    });
  });

  it('reads PORT', () => {
    expect(parseConfig([], { PORT: '3100' }).port).toBe(3100);
  });

  it('allows PORT=0 (any free port)', () => {
    expect(parseConfig([], { PORT: '0' }).port).toBe(0);
  });

  it.each(['abc', '70000', '-1', '1.5', ''])('rejects PORT=%s with a readable error', (port) => {
    expect(() => parseConfig([], { PORT: port })).toThrow(/PORT/);
  });

  it('reads how long seats wait', () => {
    expect(parseConfig([], { LOBBY_SEAT_MS: '4000', GAME_SEATS_MS: '5000' }).seatLimits).toEqual({
      lobbyMs: 4000,
      gameMs: 5000,
    });
  });

  it('reads how long the walk to the next room takes', () => {
    expect(parseConfig([], { WALK_MS: '600' }).walkMs).toBe(600);
  });

  describe.each(['LOBBY_SEAT_MS', 'GAME_SEATS_MS', 'WALK_MS'])('%s', (name) => {
    it.each(['abc', '0', '-1', '1.5', ''])('=%s is rejected with a readable error', (value) => {
      expect(() => parseConfig([], { [name]: value })).toThrow(new RegExp(`${name}.*"${value}"`));
    });
  });

  it.each([0, 2026, 4_294_967_295])('reads GAME_SEED=%i', (seed) => {
    expect(parseConfig([], { GAME_SEED: String(seed) }).seed).toBe(seed);
  });

  it.each(['', ' 5', 'abc', '-1', '1.5', '1e3', '4294967296'])(
    'rejects GAME_SEED="%s" without repeating it',
    (seed) => {
      expect(() => parseConfig([], { GAME_SEED: seed })).toThrow(
        /^GAME_SEED must be a whole number from 0 to 4294967295\.$/,
      );
    },
  );

  it('reads ADVENTURE_DIR', () => {
    expect(parseConfig([], { ADVENTURE_DIR: 'tests/adventures/x' }).adventureDir).toBe('tests/adventures/x');
  });

  it.each(['', ' '])('rejects ADVENTURE_DIR="%s" with a readable error', (dir) => {
    expect(() => parseConfig([], { ADVENTURE_DIR: dir })).toThrow(/ADVENTURE_DIR/);
  });

  it('saves in the folder of the family only when nothing is set for tests', () => {
    expect(SAVES_DIR).toMatch(/[\\/]saves$/);
    expect(parseConfig(['--prod'], { PORT: '3100', WALK_MS: '600' }).savesDir).toBe(SAVES_DIR);
    expect(parseConfig([], { ADVENTURE_DIR: 'x' }).savesDir).toBeNull();
    expect(parseConfig([], { GAME_SEED: '0' }).savesDir).toBeNull();
  });

  it.each([{}, { ADVENTURE_DIR: 'x' }, { GAME_SEED: '5' }])('saves in SAVES_DIR, also with %o', (env) => {
    expect(parseConfig([], { ...env, SAVES_DIR: 'other/saves' }).savesDir).toBe('other/saves');
  });

  it.each(['', ' '])('rejects SAVES_DIR="%s" with a readable error', (dir) => {
    expect(() => parseConfig([], { SAVES_DIR: dir })).toThrow(/SAVES_DIR/);
  });

  it('reads LAN_IP', () => {
    expect(parseConfig([], { LAN_IP: '192.168.1.20' }).lanIp).toBe('192.168.1.20');
  });

  it.each(['abc', '', '192.168.1', 'fe80::1', '127.0.0.1', '0.0.0.0'])(
    'rejects LAN_IP=%s with a readable error',
    (lanIp) => {
      expect(() => parseConfig([], { LAN_IP: lanIp })).toThrow(/LAN_IP/);
    },
  );
});
