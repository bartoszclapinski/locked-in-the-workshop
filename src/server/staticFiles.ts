import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

/** Serves files from `distDir`; answers 404 for anything outside it. */
export async function serveStatic(distDir: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const root = resolve(distDir);
  const url = req.url ?? '/';
  const pathname = decodePathname(url);
  const target = pathname === null ? null : resolve(join(root, pathname));
  if (target === null || !isInside(root, target)) {
    notFound(res);
    return;
  }
  const info = await stat(target).catch(() => null);
  if (info?.isDirectory()) {
    if (!pathname?.endsWith('/')) {
      res.writeHead(301, { location: directoryLocation(root, target) + queryOf(url) }).end();
      return;
    }
    await sendFile(join(target, 'index.html'), res);
    return;
  }
  await sendFile(target, res);
}

function decodePathname(url: string): string | null {
  const raw = url.split('?')[0] ?? '/';
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** From the first `?` on, as it came; empty without one. */
function queryOf(url: string): string {
  const start = url.indexOf('?');
  return start === -1 ? '' : url.slice(start);
}

/** `/a/b/` for a directory inside `root`: always a path on this host, percent-encoded. */
function directoryLocation(root: string, target: string): string {
  const segments = relative(root, target)
    .split(sep)
    .filter((part) => part !== '');
  if (segments.length === 0) return '/';
  return `/${segments.map(encodeURIComponent).join('/')}/`;
}

function isInside(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith(sep) && !rel.includes(':'));
}

async function sendFile(file: string, res: ServerResponse): Promise<void> {
  const body = await readFile(file).catch(() => null);
  if (body === null) {
    notFound(res);
    return;
  }
  const type = CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type }).end(body);
}

export function notFound(res: ServerResponse): void {
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
}
