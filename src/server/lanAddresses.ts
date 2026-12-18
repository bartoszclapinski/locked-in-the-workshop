import type { NetworkInterfaceInfo } from 'node:os';

type Interfaces = Readonly<Record<string, readonly NetworkInterfaceInfo[] | undefined>>;

/** External IPv4 addresses of the laptop, in the order the OS reports them. */
export function lanIPv4(interfaces: Interfaces): string[] {
  return Object.values(interfaces)
    .flatMap((list) => list ?? [])
    .filter((info) => !info.internal && (info.family === 'IPv4' || (info.family as unknown) === 4))
    .map((info) => info.address);
}

export function startupBanner(port: number, ips: readonly string[]): string {
  const lines = ['Locked in the Workshop is running.', `  TV (on this laptop): http://localhost:${port}/tv/`];
  if (ips.length === 0) {
    lines.push('  Phones: no network address found - connect the laptop to the home Wi-Fi.');
  } else {
    lines.push(...ips.map((ip) => `  Phones:              http://${ip}:${port}/phone/`));
  }
  return lines.join('\n');
}
