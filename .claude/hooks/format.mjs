// PostToolUse hook: formatuje plik po edycji przez Claude Code (Prettier).
// Dostaje JSON na stdin; nigdy nie blokuje pracy (zawsze kończy się kodem 0).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

let input = '';
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  try {
    const filePath = JSON.parse(input)?.tool_input?.file_path;
    if (!filePath || !existsSync(filePath)) return;
    if (!/\.(ts|js|mjs|json|css|html|md)$/.test(filePath)) return;
    if (filePath.includes('docs/design/')) return; // projekt graficzny zostaje nietknięty
    execFileSync('npx', ['--no-install', 'prettier', '--write', '--ignore-unknown', filePath], {
      stdio: 'ignore',
      shell: process.platform === 'win32',
    });
  } catch {
    // brak Prettiera lub błąd formatowania nie przerywa pracy
  }
});
