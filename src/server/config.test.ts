import { describe, expect, it } from 'vitest';
import { parseConfig } from './config';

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
    });
  });

  it('reads --prod', () => {
    expect(parseConfig(['--prod'], {}).prod).toBe(true);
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

  it('reads ADVENTURE_DIR', () => {
    expect(parseConfig([], { ADVENTURE_DIR: 'tests/adventures/x' }).adventureDir).toBe('tests/adventures/x');
  });

  it.each(['', ' '])('rejects ADVENTURE_DIR="%s" with a readable error', (dir) => {
    expect(() => parseConfig([], { ADVENTURE_DIR: dir })).toThrow(/ADVENTURE_DIR/);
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
