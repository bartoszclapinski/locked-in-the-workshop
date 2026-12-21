import type { NetworkInterfaceInfo } from 'node:os';

type Interfaces = Readonly<Record<string, readonly NetworkInterfaceInfo[] | undefined>>;

const VIRTUAL_NAME = /vethernet|wsl|hyper-v|virtualbox|vboxnet|vmware|vmnet|docker|^br-|^veth/i;
/** VirtualBox, VMware, Hyper-V and Docker; Windows may name their adapters just "Ethernet 3". */
const VIRTUAL_MAC = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:15:5d|02:42)/i;

/** Typical home networks, best first. */
const HOME_RANGES = [/^192\.168\./, /^10\./, /^172\.(1[6-9]|2\d|3[01])\./];

/** IPv4 addresses phones may reach the laptop at, the most probable home Wi-Fi address first. */
export function rankLanAddresses(interfaces: Interfaces): string[] {
  return (
    Object.entries(interfaces)
      .flatMap(([name, infos]) => (infos ?? []).map((info) => ({ name, info })))
      .filter(({ info }) => !info.internal && isIPv4(info) && !info.address.startsWith('169.254.'))
      .map(({ name, info }) => ({ address: info.address, rank: rankOf(name, info) }))
      // The sort is stable, so equal ranks keep the system order.
      .sort((a, b) => a.rank - b.rank)
      .map(({ address }) => address)
  );
}

function isIPv4(info: NetworkInterfaceInfo): boolean {
  return info.family === 'IPv4' || (info.family as unknown) === 4;
}

function rankOf(name: string, info: NetworkInterfaceInfo): number {
  const range = HOME_RANGES.findIndex((pattern) => pattern.test(info.address));
  const rangeRank = range === -1 ? HOME_RANGES.length : range;
  const isVirtual = VIRTUAL_NAME.test(name) || VIRTUAL_MAC.test(info.mac);
  return isVirtual ? rangeRank + HOME_RANGES.length + 1 : rangeRank;
}

/** A typo in `LAN_IP` would give a QR code that leads nowhere, so the host should see it. */
export function foreignLanIpWarning(lanIp: string | null, interfaces: Interfaces): string | null {
  if (lanIp === null) return null;
  const own = Object.values(interfaces).flatMap((infos) => (infos ?? []).map((info) => info.address));
  if (own.includes(lanIp)) return null;
  return `Warning: LAN_IP=${lanIp} is not an address of this laptop, so phones may not be able to connect.`;
}

/** The address of the TV page on the laptop itself. */
export function tvUrl(port: number): string {
  return `http://localhost:${port}/tv/`;
}

export function startupBanner(port: number, ips: readonly string[], qrAddress: string | null): string {
  const lines = ['Locked in the Workshop is running.', `  TV (on this laptop): ${tvUrl(port)}`];
  if (qrAddress === null) {
    lines.push('  Phones: no network address found - connect the laptop to the home Wi-Fi and start again.');
    return lines.join('\n');
  }
  const others = ips.filter((ip) => ip !== qrAddress);
  lines.push(`  Phones:              http://${qrAddress}:${port}/phone/  <- in the QR code`);
  lines.push(...others.map((ip) => `  Phones:              http://${ip}:${port}/phone/`));
  lines.push('  If phones cannot open the QR address, set LAN_IP to another address and start again.');
  return lines.join('\n');
}

/** What the host can do next, printed under the addresses. */
export function hostLines(opensBrowser: boolean): string {
  return [
    ...(opensBrowser ? ['  The TV page is opening in the browser of this laptop.'] : []),
    '  F11 in the browser: full screen on and off.',
    '  Ctrl+C in this window ends the game.',
  ].join('\n');
}
