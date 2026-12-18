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
    // Granica modułów: logika gry nie zna sieci, Node ani Phasera (ADR 0003).
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'ws', 'phaser', 'qrcode'],
              message: 'src/shared musi być czyste (ADR 0003).',
            },
            {
              group: ['**/server/**', '**/client/**'],
              message: 'src/shared nie importuje serwera ani klientów.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
