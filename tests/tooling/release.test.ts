import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, root), 'utf8');

describe('the starters of the packages', () => {
  const cmd = read('scripts/release/PLAY.cmd');
  const sh = read('scripts/release/play.sh');

  it('PLAY.cmd has Windows line ends everywhere and switches to UTF-8 before the first Polish letter', () => {
    const lines = cmd.split('\r\n');
    expect(lines.length).toBeGreaterThan(10);
    expect(cmd.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    const outsideAscii = lines.findIndex((line) => /[^ -~]/.test(line));
    expect(lines.slice(0, outsideAscii)).toContain('chcp 65001 >nul');
  });

  it('play.sh has only Unix line ends and asks for the oldest Node that package.json allows', () => {
    expect(sh).not.toContain('\r');
    const { engines } = JSON.parse(read('package.json')) as { engines: { node: string } };
    const [, major, minor] = /^>=(\d+)\.(\d+)$/.exec(engines.node) ?? [];
    expect(minor).toBeDefined();
    expect(sh).toContain(`a > ${major} || (a === ${major} && b >= ${minor})`);
  });
});

describe.each(['README.md', 'README.pl.md', 'docs/manual/en.md', 'docs/manual/pl.md', 'docs/DEVELOPMENT.md'])(
  '%s',
  (name) => {
    const text = read(name);

    it('has no link to a missing file', () => {
      const links = [...text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].flatMap(([, link]) => link ?? []);
      const local = links.filter((link) => !link.startsWith('http'));
      expect(local.length).toBeGreaterThan(0);
      expect(local.filter((link) => !existsSync(new URL(link, new URL(name, root))))).toEqual([]);
    });
  },
);
