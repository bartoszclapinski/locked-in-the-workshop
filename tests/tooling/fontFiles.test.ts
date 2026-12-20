import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const FOLDER = path.resolve(import.meta.dirname, '../../assets/fonts');
/** What one page may load, in bytes. */
const LIMIT = 300 * 1024;

const FONTS = [
  { file: 'fredoka.woff2', license: 'OFL-Fredoka.txt', project: 'The Fredoka Project Authors' },
  { file: 'rubik.woff2', license: 'OFL-Rubik.txt', project: 'The Rubik Project Authors' },
];

const read = (file: string): Buffer => readFileSync(path.join(FOLDER, file));

describe('the font files', () => {
  it('are the ones whose licenses are checked here', () => {
    const files = readdirSync(FOLDER).filter((name) => /\.(woff2?|ttf|otf)$/.test(name));
    expect(files.sort()).toEqual(FONTS.map(({ file }) => file));
  });

  it.each(FONTS)('$file is a woff2 font with its license next to it', ({ file, license, project }) => {
    expect(read(file).subarray(0, 4).toString('latin1')).toBe('wOF2');
    const text = read(license).toString('utf8');
    expect(text).toMatch(new RegExp(`^Copyright \\d{4} ${project}`));
    expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });

  it('are small enough for one page, which loads all of them', () => {
    const size = FONTS.reduce((sum, { file }) => sum + read(file).length, 0);
    expect(size).toBeLessThanOrEqual(LIMIT);
  });
});
