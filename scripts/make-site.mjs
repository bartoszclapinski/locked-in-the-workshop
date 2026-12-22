// Builds the website into `_site/`: `npm run site`. GitHub Pages publishes it, see `.github/workflows/site.yml`.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { home, manual } from '../site/pages.mjs';
import en from '../site/texts/en.mjs';
import pl from '../site/texts/pl.mjs';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const { version } = JSON.parse(readFileSync(at('package.json'), 'utf8'));

rmSync(at('_site'), { recursive: true, force: true });
for (const [folder, texts] of [
  ['_site', en],
  ['_site/pl', pl],
]) {
  mkdirSync(at(folder), { recursive: true });
  writeFileSync(at(`${folder}/index.html`), home(texts, version));
  writeFileSync(at(`${folder}/manual.html`), manual(texts));
}
for (const name of ['style.css', 'site.js', 'icon.svg', 'media']) {
  cpSync(at(`site/${name}`), at(`_site/${name}`), { recursive: true });
}
for (const name of ['fredoka.woff2', 'rubik.woff2', 'OFL-Fredoka.txt', 'OFL-Rubik.txt']) {
  cpSync(at(`assets/fonts/${name}`), at(`_site/fonts/${name}`));
}
