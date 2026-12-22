import { builtinModules } from 'node:module';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Bare Node built-ins (`fs`, `path`, …); the `node:` prefix is covered by a pattern.
const bareBuiltins = builtinModules.filter((name) => !name.startsWith('_') && !name.startsWith('node:'));

const nodePrefix = { group: ['node:*'], message: 'Node APIs are not allowed here.' };
const nodeBuiltins = bareBuiltins.map((name) => ({ name, message: 'Node APIs are not allowed here.' }));

function sharedRestrictions(extraTooling) {
  return {
    paths: nodeBuiltins,
    patterns: [
      nodePrefix,
      {
        group: ['ws', 'phaser', 'qrcode', 'vite', '@playwright/*', 'eslint', ...extraTooling],
        message: 'src/shared must stay pure (ADR 0003).',
      },
      {
        group: ['**/server/**', '**/client/**'],
        message: 'src/shared does not import the server or the clients.',
      },
    ],
  };
}

export default tseslint.config(
  { ignores: ['dist', 'release', '_site', '.night', 'node_modules', 'docs/design', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // Module boundary: game logic knows nothing about the network, Node, Phaser or tooling (ADR 0003).
    files: ['src/shared/**/*.ts'],
    ignores: ['src/shared/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', sharedRestrictions(['vitest'])] },
  },
  {
    // Unit tests of shared logic may use Vitest, nothing else changes.
    files: ['src/shared/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', sharedRestrictions([])] },
  },
  {
    // Clients run in the browser and talk to the server only over the protocol.
    files: ['src/client/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: nodeBuiltins,
          patterns: [
            nodePrefix,
            { group: ['ws'], message: 'Clients use the browser WebSocket.' },
            { group: ['**/server/**'], message: 'Clients do not import the server.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/server/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/client/**'], message: 'The server does not import the clients.' },
            { group: ['phaser'], message: 'Phaser belongs to the TV client.' },
          ],
        },
      ],
    },
  },
  prettier,
);
