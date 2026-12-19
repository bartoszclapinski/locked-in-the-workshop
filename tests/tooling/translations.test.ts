import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkContentFiles, checkStringsFiles } from './translationCheck';

const fromRepo = (folder: string): string => fileURLToPath(new URL(`../../${folder}`, import.meta.url));

describe('every player-facing text exists in Polish and English', () => {
  it('in every strings.ts of the clients', async () => {
    const { files, problems } = await checkStringsFiles(fromRepo('src/client'));
    expect(files).toEqual(expect.arrayContaining(['common/strings.ts', 'phone/strings.ts', 'tv/strings.ts']));
    expect(problems).toEqual([]);
  });

  it('in every JSON file of content', () => {
    const { files, problems } = checkContentFiles(fromRepo('content'));
    expect(files).toEqual(expect.arrayContaining(['room-codes.json', 'rooms/packing-room-v1.json']));
    expect(problems).toEqual([]);
  });
});
