import { describe, expect, it } from 'vitest';
import { wsUrl } from './wsUrl';

describe('wsUrl', () => {
  it('uses the page host and port', () => {
    expect(wsUrl({ protocol: 'http:', host: '192.168.1.5:5173' }, 'phone')).toBe(
      'ws://192.168.1.5:5173/ws?role=phone',
    );
  });

  it('uses wss on https', () => {
    expect(wsUrl({ protocol: 'https:', host: 'example.test' }, 'tv')).toBe('wss://example.test/ws?role=tv');
  });
});
