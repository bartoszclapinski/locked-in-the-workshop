// PostToolUse hook: formats a file after Claude Code edits it (Prettier).
// Receives JSON on stdin; never blocks work (always exits with code 0).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

let input = '';
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  try {
    const filePath = JSON.parse(input)?.tool_input?.file_path;
    if (!filePath || !existsSync(filePath)) return;
    if (!/\.(ts|js|mjs|json|css|html|md)$/.test(filePath)) return;
    if (filePath.includes('docs/design/')) return; // the visual design stays untouched
    execFileSync('npx', ['--no-install', 'prettier', '--write', '--ignore-unknown', filePath], {
      stdio: 'ignore',
      shell: process.platform === 'win32',
    });
  } catch {
    // a missing Prettier or a formatting error does not interrupt work
  }
});
