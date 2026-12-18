import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { lanIPv4, startupBanner } from './lanAddresses';

function iface(address: string, family: 'IPv4' | 'IPv6', internal: boolean): NetworkInterfaceInfo {
  const base = { address, netmask: '', mac: '00:00:00:00:00:00', internal, cidr: null };
  return family === 'IPv4' ? { ...base, family } : { ...base, family, scopeid: 0 };
}

describe('lanIPv4', () => {
  it('keeps external IPv4 addresses only', () => {
    const interfaces = {
      lo: [iface('127.0.0.1', 'IPv4', true), iface('::1', 'IPv6', true)],
      wifi: [iface('192.168.1.20', 'IPv4', false), iface('fe80::1', 'IPv6', false)],
      eth: [iface('10.0.0.5', 'IPv4', false)],
      gone: undefined,
    };
    expect(lanIPv4(interfaces)).toEqual(['192.168.1.20', '10.0.0.5']);
  });

  it('accepts the numeric family some Node versions report', () => {
    const numeric = { ...iface('192.168.1.20', 'IPv4', false), family: 4 } as unknown as NetworkInterfaceInfo;
    expect(lanIPv4({ wifi: [numeric] })).toEqual(['192.168.1.20']);
  });
});

describe('startupBanner', () => {
  it('lists the TV address and one phone address per LAN IP', () => {
    const banner = startupBanner(3000, ['192.168.1.20', '10.0.0.5']);
    expect(banner).toContain('http://localhost:3000/tv/');
    expect(banner).toContain('http://192.168.1.20:3000/phone/');
    expect(banner).toContain('http://10.0.0.5:3000/phone/');
  });

  it('explains what to do without a LAN address', () => {
    const banner = startupBanner(3000, []);
    expect(banner).toContain('http://localhost:3000/tv/');
    expect(banner).not.toContain('/phone/');
    expect(banner).toMatch(/Wi-?Fi/i);
  });
});
