// Makes the packages that players download from GitHub: `npm run release`. See docs/architecture/adr/0006.
//
// Both hold the built pages, the server in one file, the rooms and the instructions. The one for Windows also holds
// Node.js, so that nothing has to be installed; the other one needs Node.js on the computer.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const NODE = {
  name: 'node-v22.24.0-win-x64',
  sha256: '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366',
};
const FOLDER = 'Locked in the Workshop';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'release');

const at = (...parts) => join(ROOT, ...parts);
const read = (...parts) => readFileSync(at(...parts), 'utf8');
const { version } = JSON.parse(read('package.json'));

/** The bsdtar of Windows and macOS reads and writes ZIP files; the GNU tar of Git Bash and Linux does not. */
const tar = (...args) =>
  execFileSync(process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'bsdtar', args, {
    stdio: 'inherit',
  });

async function nodeForWindows() {
  const cache = at('node_modules', '.cache', 'release');
  const zip = join(cache, `${NODE.name}.zip`);
  if (!existsSync(zip)) {
    const [, release] = /^node-(v[\d.]+)-/.exec(NODE.name);
    const response = await fetch(`https://nodejs.org/dist/${release}/${NODE.name}.zip`);
    if (!response.ok) throw new Error(`Node.js could not be downloaded: ${response.status}`);
    mkdirSync(cache, { recursive: true });
    writeFileSync(zip, Buffer.from(await response.arrayBuffer()));
  }
  const sum = createHash('sha256').update(readFileSync(zip)).digest('hex');
  if (sum !== NODE.sha256) throw new Error(`${zip} is not the official file: ${sum}`);
  tar('-xf', zip, '-C', cache, `${NODE.name}/node.exe`, `${NODE.name}/LICENSE`);
  return join(cache, NODE.name);
}

/** Plain text, because a double click on a `.md` file opens nothing on most computers. */
function instructions(language) {
  return read('content', 'family-guide', `${language}.md`)
    .replaceAll('family-night.cmd', 'PLAY.cmd')
    .replace(/^#+ (.*)$/gm, (_, title) => title.toUpperCase())
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^\w])_([^_]+)_/gm, '$1$2')
    .replace(/\r?\n/g, '\r\n');
}

function licences() {
  const parts = [
    ['Phaser', 'node_modules/phaser/LICENSE.md'],
    ['ws', 'node_modules/ws/LICENSE'],
    ['qrcode', 'node_modules/qrcode/license'],
    ['dijkstrajs', 'node_modules/dijkstrajs/LICENSE.md'],
    ['Fredoka (font)', 'assets/fonts/OFL-Fredoka.txt'],
    ['Rubik (font)', 'assets/fonts/OFL-Rubik.txt'],
  ];
  return parts.map(([name, file]) => `===== ${name} =====\n\n${read(file).trim()}\n`).join('\n\n');
}

async function gameFolder(target) {
  const game = join(target, 'game');
  mkdirSync(game, { recursive: true });
  cpSync(at('dist'), join(game, 'dist'), { recursive: true });
  for (const file of ['adventure.json', 'room-codes.json']) {
    cpSync(at('content', file), join(game, 'content', file));
  }
  for (const file of readdirSync(at('content', 'rooms')).filter((name) => name.endsWith('.json'))) {
    cpSync(at('content', 'rooms', file), join(game, 'content', 'rooms', file));
  }
  // Two folders deep, like `src/server/main.ts`: the server finds `dist`, `content` and `saves` from its own place.
  await build({
    configFile: false,
    root: ROOT,
    publicDir: false,
    logLevel: 'warn',
    ssr: { noExternal: true },
    build: {
      ssr: at('src', 'server', 'main.ts'),
      outDir: join(game, 'app', 'server'),
      target: 'node22',
      rollupOptions: { output: { entryFileNames: 'main.mjs', codeSplitting: false } },
    },
  });
  writeFileSync(join(game, 'package.json'), `${JSON.stringify({ type: 'module', version })}\n`);
  writeFileSync(join(game, 'THIRD-PARTY-LICENSES.txt'), licences());
  cpSync(at('LICENSE'), join(target, 'LICENSE.txt'));
  writeFileSync(join(target, 'How to play.txt'), `\uFEFF${instructions('en')}`);
  writeFileSync(join(target, 'Jak grać.txt'), `\uFEFF${instructions('pl')}`);
}

const zipName = (system) => `locked-in-the-workshop-${version}-${system}.zip`;
const zip = (system, parent) => tar('-a', '-cf', join(OUT, zipName(system)), '-C', parent, FOLDER);

rmSync(OUT, { recursive: true, force: true });
const [windows, other] = ['windows', 'other'].map((name) => join(OUT, name));

await gameFolder(join(other, FOLDER));
cpSync(join(other, FOLDER), join(windows, FOLDER), { recursive: true });

cpSync(at('scripts', 'release', 'play.sh'), join(other, FOLDER, 'play.sh'));
cpSync(at('scripts', 'release', 'PLAY.cmd'), join(windows, FOLDER, 'PLAY.cmd'));
cpSync(await nodeForWindows(), join(windows, FOLDER, 'game', 'node'), { recursive: true });

zip('windows', windows);
zip('mac-linux', other);
console.log(`The packages are in ${OUT}.`);
