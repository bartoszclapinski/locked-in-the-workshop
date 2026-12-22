// `npm run test:e2e`: builds the pages once, then runs the scenarios in parts at the same time, each part with its
// own game server on its own port. With arguments (a file, `--grep` …) it runs plain `playwright test` instead.
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PLAYWRIGHT = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const VITE = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
// Four cores: more parts at once make the scenarios that measure time unreliable.
const PARTS = Number(process.env.E2E_PARTS ?? 3);
/** The ports of the parts; 3101 … 3199 belong to the files with their own server (`tests/e2e/README.md`). */
const portOf = (part) => String(3100 + (part - 1) * 100);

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
const parts = Array.from({ length: PARTS }, (_, i) => runPart(i + 1));
const codes = await Promise.all(parts);
const minutes = ((Date.now() - started) / 60000).toFixed(1);
const failed = codes.flatMap((code, i) => (code === 0 ? [] : [i + 1]));
console.log(
  failed.length === 0
    ? `All ${PARTS} parts passed in ${minutes} min.`
    : `Parts that failed: ${failed.join(', ')} (${minutes} min).`,
);
process.exit(failed.length === 0 ? 0 : 1);

function runPart(part) {
  const args = [
    PLAYWRIGHT,
    'test',
    `--shard=${part}/${PARTS}`,
    `--output=test-results/part-${part}`,
    '--reporter=line',
  ];
  const env = { ...process.env, E2E_PORT: portOf(part), E2E_PREBUILT: '1' };
  const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => console.log(`[${part}] ${line}`));
  }
  return new Promise((resolve) => child.on('close', (code) => resolve(code ?? 1)));
}
