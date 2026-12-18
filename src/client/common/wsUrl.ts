export type Role = 'tv' | 'phone';

/** The game WebSocket on the same host that served the page (Vite proxies `/ws` in dev). */
export function wsUrl(location: { protocol: string; host: string }, role: Role): string {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${location.host}/ws?role=${role}`;
}
