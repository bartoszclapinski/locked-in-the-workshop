import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { foreignLanIpWarning, hostLines, rankLanAddresses, startupBanner } from './lanAddresses';

const REAL_MAC = '3c:7c:3f:12:34:56';

function ipv4(address: string, mac = REAL_MAC, internal = false): NetworkInterfaceInfo {
  return { address, netmask: '', mac, internal, cidr: null, family: 'IPv4' };
}

function ipv6(address: string, internal = false): NetworkInterfaceInfo {
  return { address, netmask: '', mac: REAL_MAC, internal, cidr: null, family: 'IPv6', scopeid: 0 };
}

describe('rankLanAddresses', () => {
  it.each([
    ['vEthernet (WSL)', '192.168.0.1'],
    ['VirtualBox Host-Only Network', '192.168.56.1'],
    ['VMware Network Adapter VMnet8', '192.168.80.1'],
    ['docker0', '172.17.0.1'],
  ])('prefers the Wi-Fi over %s in any order', (name, address) => {
    const wifi = [ipv4('192.168.1.20')];
    const virtual = [ipv4(address)];
    expect(rankLanAddresses({ [name]: virtual, 'Wi-Fi': wifi })).toEqual(['192.168.1.20', address]);
    expect(rankLanAddresses({ 'Wi-Fi': wifi, [name]: virtual })).toEqual(['192.168.1.20', address]);
  });

  it('recognises a virtual adapter by its MAC prefix', () => {
    const interfaces = {
      'Ethernet 3': [ipv4('192.168.56.1', '0A:00:27:00:00:0b')],
      'Wi-Fi': [ipv4('10.0.0.5')],
    };
    expect(rankLanAddresses(interfaces)).toEqual(['10.0.0.5', '192.168.56.1']);
  });

  it('puts typical home addresses first and keeps the system order otherwise', () => {
    const interfaces = {
      a: [ipv4('203.0.113.7')],
      b: [ipv4('172.32.0.1')],
      c: [ipv4('172.16.0.1')],
      d: [ipv4('10.0.0.5')],
      e: [ipv4('192.168.1.20')],
      f: [ipv4('192.168.1.10')],
    };
    expect(rankLanAddresses(interfaces)).toEqual([
      '192.168.1.20',
      '192.168.1.10',
      '10.0.0.5',
      '172.16.0.1',
      '203.0.113.7',
      '172.32.0.1',
    ]);
  });

  it('leaves out link-local, internal and IPv6 addresses', () => {
    const interfaces = {
      lo: [ipv4('127.0.0.1', REAL_MAC, true), ipv6('::1', true)],
      wifi: [ipv6('fe80::1'), ipv4('169.254.10.1'), ipv4('192.168.1.20')],
      gone: undefined,
    };
    expect(rankLanAddresses(interfaces)).toEqual(['192.168.1.20']);
  });

  it('returns a virtual adapter when there is nothing better', () => {
    expect(rankLanAddresses({ docker0: [ipv4('172.17.0.1')] })).toEqual(['172.17.0.1']);
  });

  it('accepts the numeric family some Node versions report', () => {
    const numeric = { ...ipv4('192.168.1.20'), family: 4 } as unknown as NetworkInterfaceInfo;
    expect(rankLanAddresses({ wifi: [numeric] })).toEqual(['192.168.1.20']);
  });
});

describe('foreignLanIpWarning', () => {
  const interfaces = { wifi: [ipv4('192.168.1.20')] };

  it('names an address that is not on this laptop', () => {
    expect(foreignLanIpWarning('203.0.113.7', interfaces)).toContain('203.0.113.7');
  });

  it('is silent when LAN_IP is on an interface or not set', () => {
    expect(foreignLanIpWarning('192.168.1.20', interfaces)).toBeNull();
    expect(foreignLanIpWarning(null, interfaces)).toBeNull();
  });
});

describe('startupBanner', () => {
  it('lists the TV and every phone address, marks the one in the QR code and mentions LAN_IP', () => {
    const lines = startupBanner(3000, ['192.168.1.20', '10.0.0.5'], '192.168.1.20').split('\n');
    const lineWith = (text: string) => lines.find((line) => line.includes(text));
    expect(lineWith('http://localhost:3000/tv/')).toBeDefined();
    expect(lineWith('http://192.168.1.20:3000/phone/')).toContain('QR');
    expect(lineWith('http://10.0.0.5:3000/phone/')).not.toContain('QR');
    expect(lineWith('LAN_IP')).toBeDefined();
  });

  it('also lists a QR address that is not on any interface', () => {
    const banner = startupBanner(3000, ['10.0.0.5'], '203.0.113.7');
    expect(banner).toMatch(/203\.0\.113\.7:3000\/phone\/.*QR/);
    expect(banner).toContain('http://10.0.0.5:3000/phone/');
  });

  it('explains what to do without a LAN address', () => {
    const banner = startupBanner(3000, [], null);
    expect(banner).toContain('http://localhost:3000/tv/');
    expect(banner).not.toContain('/phone/');
    expect(banner).toMatch(/Wi-?Fi/i);
  });
});

describe('hostLines', () => {
  const keys = ['  F11 in the browser: full screen on and off.', '  Ctrl+C in this window ends the game.'];

  it('says that the TV page is opening, and how to get full screen and end the game', () => {
    expect(hostLines(true).split('\n')).toEqual([
      '  The TV page is opening in the browser of this laptop.',
      ...keys,
    ]);
  });

  it('does not promise a browser that is not opened', () => {
    expect(hostLines(false).split('\n')).toEqual(keys);
  });
});
