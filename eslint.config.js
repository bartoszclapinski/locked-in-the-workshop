import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'docs/design', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // Module boundary: game logic knows nothing about the network, Node or Phaser (ADR 0003).
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'ws', 'phaser', 'qrcode'],
              message: 'src/shared must stay pure (ADR 0003).',
            },
            {
              group: ['**/server/**', '**/client/**'],
              message: 'src/shared does not import the server or the clients.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
