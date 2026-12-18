import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function restrictedImportErrors(filePath: string, code: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports').length;
}

describe('module boundaries', () => {
  describe('src/shared stays pure', () => {
    const file = 'src/shared/__probe__.ts';

    it.each([
      "import 'node:fs';",
      "import 'fs';",
      "import 'path';",
      "import 'phaser';",
      "import 'ws';",
      "import 'vite';",
      "import 'vitest';",
      "import '@playwright/test';",
      "import '../server/main';",
      "import '../client/tv/main';",
    ])('forbids %s', async (code) => {
      expect(await restrictedImportErrors(file, code)).toBe(1);
    });

    it('allows importing its own modules', async () => {
      expect(await restrictedImportErrors(file, "import './protocol';")).toBe(0);
    });

    it('lets unit tests use Vitest but nothing else', async () => {
      const test = 'src/shared/__probe__.test.ts';
      expect(await restrictedImportErrors(test, "import 'vitest';")).toBe(0);
      expect(await restrictedImportErrors(test, "import 'node:fs';")).toBe(1);
    });
  });

  describe('clients do not use the server or Node', () => {
    const file = 'src/client/phone/__probe__.ts';

    it.each(["import '../../server/hub';", "import 'ws';", "import 'node:os';", "import 'os';"])(
      'forbids %s',
      async (code) => {
        expect(await restrictedImportErrors(file, code)).toBe(1);
      },
    );

    it('allows shared and common client code', async () => {
      const code = "import '../../shared/protocol';\nimport '../common/connection';";
      expect(await restrictedImportErrors(file, code)).toBe(0);
    });
  });

  describe('server does not use the clients', () => {
    const file = 'src/server/__probe__.ts';

    it.each(["import '../client/tv/main';", "import 'phaser';"])('forbids %s', async (code) => {
      expect(await restrictedImportErrors(file, code)).toBe(1);
    });

    it('allows Node and ws', async () => {
      expect(await restrictedImportErrors(file, "import 'node:http';\nimport 'ws';")).toBe(0);
    });
  });
});
