import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkContentFiles, checkStringsFiles, contentProblems, stringsProblems } from './translationCheck';

const FILE = 'phone/strings.ts';

/** The only problem, which must name the file and the key or place. */
function expectOneProblem(problems: string[], ...parts: string[]): void {
  expect(problems).toHaveLength(1);
  for (const part of parts) expect(problems[0]).toContain(part);
}

describe('stringsProblems', () => {
  const check = (pl: object, en: object, same: string[] = []): string[] =>
    stringsProblems(FILE, { pl, en }, same);

  it('accepts complete tables', () => {
    const pl = {
      join: 'Dołącz',
      greeting: (name: string) => `Cześć, ${name}!`,
      gave: (from: string, to: string) => `${from} daje: ${to}`,
    };
    const en = {
      join: 'Join',
      greeting: (name: string) => `Hi, ${name}!`,
      gave: (from: string, to: string) => `${to} gets it from ${from}`,
    };
    expect(check(pl, en)).toEqual([]);
  });

  it('finds a key missing in one language', () => {
    expectOneProblem(check({}, { join: 'Join' }), FILE, 'pl.join', 'missing');
    expectOneProblem(check({ join: 'Dołącz' }, {}), FILE, 'en.join', 'missing');
  });

  it.each(['', '   '])('finds the empty text "%s"', (empty) => {
    expectOneProblem(check({ join: empty }, { join: 'Join' }), FILE, 'pl.join', 'empty');
    expectOneProblem(check({ join: 'Dołącz' }, { join: empty }), FILE, 'en.join', 'empty');
  });

  it('finds a function that ignores its value', () => {
    const pl = { greeting: (name: string) => `Cześć, ${name}!` };
    expectOneProblem(check(pl, { greeting: (name: string) => `Hi!${name.slice(99)}` }), FILE, 'en.greeting');
  });

  it('finds a function that shows only one of two values', () => {
    const pl = { gave: (from: string, to: string) => `${from} daje: ${to}` };
    const en = { gave: (from: string, to: string) => `${from} gives${to.slice(99)}` };
    expectOneProblem(check(pl, en), FILE, 'en.gave', 'value 2');
  });

  it('finds an English text with fewer values than the Polish one', () => {
    const pl = { gave: (from: string, to: string) => `${from} daje: ${to}` };
    expectOneProblem(check(pl, { gave: (from: string) => `${from} gives` }), FILE, 'en.gave', 'value 2');
    expectOneProblem(
      check({ hi: (name: string) => `Cześć, ${name}!` }, { hi: 'Hi!' }),
      FILE,
      'en.hi',
      'value 1',
    );
  });

  it('finds a function without any value', () => {
    const problems = check({ join: () => 'Dołącz' }, { join: 'Join' });
    expectOneProblem(problems, FILE, 'pl.join', 'no value');
  });

  it('finds a function that throws', () => {
    const en = {
      greeting: (name: string) => {
        throw new Error(`broken ${name}`);
      },
    };
    const pl = { greeting: (name: string) => `Cześć, ${name}!` };
    expectOneProblem(check(pl, en), FILE, 'en.greeting', 'throws');
  });

  it.each([5, null, ['Join'], { text: 'Join' }])('finds %j, which is not a text', (value) => {
    expectOneProblem(check({ join: 'Dołącz' }, { join: value }), FILE, 'en.join');
  });

  it('finds a function that does not return a text', () => {
    const en = { greeting: (name: string) => [name] };
    expectOneProblem(
      check({ greeting: (name: string) => `Cześć, ${name}!` }, en),
      FILE,
      'en.greeting',
      'not a text',
    );
  });

  it('finds a module without one of the tables', () => {
    expectOneProblem(stringsProblems(FILE, { pl: {} }, []), FILE, 'strings.en');
    expectOneProblem(stringsProblems(FILE, { en: {} }, []), FILE, 'strings.pl');
    expect(stringsProblems(FILE, undefined, [])).toHaveLength(2);
  });

  it('finds an identical text unless it is on the list', () => {
    const table = { start: 'Start' };
    expectOneProblem(check(table, table), FILE, 'start', 'Start');
    expect(check(table, table, ['Start'])).toEqual([]);
  });

  it('finds an identical result of a function unless it is on the list', () => {
    const table = { count: (n: string) => `${n} / 6` };
    expectOneProblem(check(table, table), FILE, 'count', '7001 / 6');
    expect(check(table, table, ['7001 / 6'])).toEqual([]);
  });
});

describe('contentProblems', () => {
  const FILE = 'rooms/packing-room.json';
  const good = { pl: 'Paczkarnia', en: 'Packing room' };

  it('accepts complete texts and data without texts', () => {
    expect(contentProblems(FILE, { name: good, objects: [{ name: good, x: 1, note: null }] }, [])).toEqual(
      [],
    );
    expect(contentProblems('room-codes.json', ['MRÓZ'], [])).toEqual([]);
  });

  it('names the place of a broken text', () => {
    const broken = { pl: 'Skrzynia' };
    expectOneProblem(contentProblems(FILE, broken, []), FILE, '"en" is missing');
    expectOneProblem(contentProblems(FILE, { room: { name: broken } }, []), FILE, 'room.name: ');
    const objects = [{ name: good }, {}, { name: broken }];
    expectOneProblem(contentProblems(FILE, { objects }, []), FILE, 'objects[2].name: ');
  });

  it('finds only en, an extra key and a blank text', () => {
    expectOneProblem(contentProblems(FILE, { name: { en: 'Crate' } }, []), 'name: ', '"pl"');
    expectOneProblem(contentProblems(FILE, { name: { ...good, de: 'Kiste' } }, []), 'name: ', '"de"');
    expectOneProblem(contentProblems(FILE, { name: { pl: ' ', en: 'Crate' } }, []), 'name: ', '"pl"');
  });

  it('finds an identical text unless it is on the list', () => {
    const data = { name: { pl: 'Start', en: 'Start' } };
    expectOneProblem(contentProblems(FILE, data, []), FILE, 'name: ', 'Start');
    expect(contentProblems(FILE, data, ['Start'])).toEqual([]);
  });

  it('finds every broken text in a file', () => {
    expect(contentProblems(FILE, [{ pl: 'a' }, { en: 'b' }], [])).toHaveLength(2);
  });
});

describe('files are found without registering them', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'translations-'));
    mkdirSync(path.join(root, 'new', 'deep'), { recursive: true });
  });

  afterEach(() => {
    rmSync(root, { recursive: true });
  });

  it('checks a nested strings.ts', async () => {
    writeFileSync(
      path.join(root, 'new', 'deep', 'strings.ts'),
      "export const strings = { pl: { join: 'Dołącz' as string }, en: {} };",
    );
    const { files, problems } = await checkStringsFiles(root);
    expect(files).toEqual(['new/deep/strings.ts']);
    expectOneProblem(problems, 'new/deep/strings.ts', 'en.join');
  });

  it('names a strings.ts that cannot be loaded', async () => {
    writeFileSync(path.join(root, 'new', 'strings.ts'), "throw new Error('broken');");
    expectOneProblem((await checkStringsFiles(root)).problems, 'new/strings.ts');
  });

  it('checks a nested JSON file and names one that is not JSON', () => {
    writeFileSync(path.join(root, 'new', 'deep', 'room.json'), '{ "name": { "pl": "Skrzynia" } }');
    writeFileSync(path.join(root, 'new', 'oops.json'), '{ "name": ');
    const { files, problems } = checkContentFiles(root);
    expect(files).toEqual(['new/deep/room.json', 'new/oops.json']);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('new/deep/room.json: name: ');
    expect(problems[1]).toContain('new/oops.json: ');
  });
});
