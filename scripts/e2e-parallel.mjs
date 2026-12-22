// `npm run test:e2e`: builds the pages once, then runs the scenarios in parts at the same time, each part with its
// own game server on its own port. With arguments (a file, `--grep` …) it runs plain `playwright test` instead.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PLAYWRIGHT = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const VITE = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
// Four cores: with three parts and other work on the computer, a scenario with a 1-second limit failed.
const PARTS = Number(process.env.E2E_PARTS ?? 2);
/** The ports of the parts; 3101 … 3199 belong to the files with their own server (`tests/e2e/README.md`). */
const portOf = (part) => String(3100 + (part - 1) * 100);

/**
 * About how many minutes a file takes; a file that is not here counts as `OTHER_MINUTES`. The numbers only balance the
 * parts: a wrong one makes the run longer, never incomplete. (`--shard` splits by the alphabet, so one part had most
 * of the work.)
 */
const MINUTES = {
  'card-layout.spec.ts': 13,
  'adventure-end.spec.ts': 2.6,
  'pad.spec.ts': 2.1,
  'adventure-middle.spec.ts': 1.6,
  'safe.spec.ts': 1.6,
  'hold.spec.ts': 1.4,
  'sharp-picture.spec.ts': 1.3,
  'adventure-start.spec.ts': 1.2,
  'elf-choice.spec.ts': 1,
  'return.spec.ts': 1,
};
const OTHER_MINUTES = 0.5;

const extra = process.argv.slice(2);
if (extra.length > 0 || PARTS < 2) {
  const run = spawnSync(process.execPath, [PLAYWRIGHT, 'test', ...extra], { cwd: ROOT, stdio: 'inherit' });
  process.exit(run.status ?? 1);
}

const build = spawnSync(process.execPath, [VITE, 'build', '--logLevel', 'warn'], {
  cwd: ROOT,
  stdio: 'inherit',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const started = Date.now();
const parts = shareFiles().map((files, i) => runPart(i + 1, files));
const codes = await Promise.all(parts);
const minutes = ((Date.now() - started) / 60000).toFixed(1);
const failed = codes.flatMap((code, i) => (code === 0 ? [] : [i + 1]));
console.log(
  failed.length === 0
    ? `All ${PARTS} parts passed in ${minutes} min.`
    : `Parts that failed: ${failed.join(', ')} (${minutes} min).`,
);
process.exit(failed.length === 0 ? 0 : 1);

/** Every scenario file in exactly one part: the longest first, always to the part with the least work. */
function shareFiles() {
  const minutesOf = (file) => MINUTES[file] ?? OTHER_MINUTES;
  const files = readdirSync(new URL('../tests/e2e/', import.meta.url))
    .filter((file) => file.endsWith('.spec.ts'))
    .sort((a, b) => minutesOf(b) - minutesOf(a) || a.localeCompare(b));
  const shares = Array.from({ length: PARTS }, () => ({ minutes: 0, files: [] }));
  for (const file of files) {
    const least = shares.reduce((a, b) => (b.minutes < a.minutes ? b : a));
    least.files.push(`tests/e2e/${file}`);
    least.minutes += minutesOf(file);
  }
  return shares.map((share) => share.files);
}

function runPart(part, files) {
  const args = [PLAYWRIGHT, 'test', ...files, `--output=test-results/part-${part}`, '--reporter=line'];
  const env = { ...process.env, E2E_PORT: portOf(part), E2E_PREBUILT: '1' };
  const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => console.log(`[${part}] ${line}`));
  }
  return new Promise((resolve) => child.on('close', (code) => resolve(code ?? 1)));
}
