import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string): string => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');

/** `family-night.cmd` can only be run on Windows and by hand; these are the ways to break it without noticing. */
describe('family-night.cmd', () => {
  const file = read('family-night.cmd');
  const lines = file.split('\r\n');

  it('has Windows line ends everywhere, because cmd misreads the others', () => {
    expect(lines.length).toBeGreaterThan(10);
    expect(file.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(file.endsWith('\r\n')).toBe(true);
    expect(read('.gitattributes')).toMatch(/^\*\.cmd text eol=crlf$/m);
  });

  it('starts without a BOM and switches to UTF-8 before the first Polish letter', () => {
    expect(file.startsWith('@echo off')).toBe(true);
    const outsideAscii = lines.findIndex((line) => /[^ -~]/.test(line));
    expect(outsideAscii).toBeGreaterThan(0);
    expect(lines.slice(0, outsideAscii)).toContain('chcp 65001 >nul');
  });

  it('starts the game in its own folder and comes back when the game ends', () => {
    expect(lines).toContain('cd /d "%~dp0"');
    expect(lines).toContain('call npm run start <nul');
  });

  it('asks for the oldest Node that package.json allows', () => {
    const { engines } = JSON.parse(read('package.json')) as { engines: { node: string } };
    const [, major, minor] = /^>=(\d+)\.(\d+)$/.exec(engines.node) ?? [];
    expect(minor).toBeDefined();
    expect(file).toContain(`a > ${major} || (a === ${major} && b >= ${minor})`);
    expect(file.match(/\b\d\d\.\d\d\b/g)).toEqual([`${major}.${minor}`, `${major}.${minor}`]);
  });
});
