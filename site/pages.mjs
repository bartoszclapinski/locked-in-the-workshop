// The two pages of the website, the same for both languages. The texts are in `texts/`.

const REPO = 'https://github.com/bartoszclapinski/locked-in-the-workshop';
const SITE = 'https://bartoszclapinski.github.io/locked-in-the-workshop/';

const list = (items, show) => items.map(show).join('');
const steps = (items) => `<ol class="steps">${list(items, (item) => `<li><span>${item}</span></li>`)}</ol>`;
const elf = (id) =>
  `<svg class="elf" style="--elf:var(--${id})" viewBox="10 0 40 78" aria-hidden="true"><use href="#elf"/></svg>`;

const ELF = `<svg width="0" height="0" class="hidden" aria-hidden="true"><symbol id="elf" viewBox="10 0 40 78">
<ellipse cx="30" cy="73" rx="17" ry="5" fill="#0005"/><rect x="16" y="40" width="28" height="33" rx="12" fill="var(--elf)"/>
<rect x="16" y="55" width="28" height="5" fill="#0004"/><circle cx="30" cy="31" r="12" fill="#eacab1"/>
<path d="M17 27h26L35 3z" fill="var(--elf)"/><rect x="15" y="23" width="30" height="7" rx="3.5" fill="#f6f1e7"/>
<circle cx="35" cy="4.5" r="4.5" fill="#f6f1e7"/><circle cx="25.5" cy="33" r="1.8" fill="#0f1624"/><circle cx="34.5" cy="33" r="1.8" fill="#0f1624"/>
</symbol></svg>`;

function page(t, { name, title, body, script = '' }) {
  const base = t.lang === 'en' ? '' : '../';
  const file = name === 'index' ? '' : `${name}.html`;
  const other = t.lang === 'en' ? `pl/${file}` : `../${file}`;
  const home = name === 'index' ? '' : './';
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${t.description}">
<meta name="theme-color" content="#080f1f">
<link rel="canonical" href="${SITE}${t.lang === 'en' ? '' : 'pl/'}${file}">
<link rel="alternate" hreflang="en" href="${SITE}${file}">
<link rel="alternate" hreflang="pl" href="${SITE}pl/${file}">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${t.description}">
<meta property="og:image" content="${SITE}media/play-${t.lang}.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml">
<link rel="preload" href="${base}fonts/fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css">
</head>
<body class="${name}">
${ELF}
<header class="top">
<a class="brand" href="${home || '#'}">${elf('strongman')}<span>${t.title}</span></a>
<nav>
<a href="manual.html"${name === 'manual' ? ' aria-current="page"' : ''}>${t.nav.manual}</a>
<a href="${home}#download">${t.nav.download}</a>
<a href="${REPO}">${t.nav.code}</a>
<a class="language" href="${other || './'}" lang="${t.lang === 'en' ? 'pl' : 'en'}">${t.otherLanguage}</a>
</nav>
</header>
${body(base)}
<footer>
<video class="sleigh" src="${base}media/sleigh.mp4" poster="${base}media/sleigh.jpg" muted playsinline preload="none" data-play aria-label="${t.end.alt}"></video>
<div class="last"><p class="wish">${t.end.wish}</p>
<p>${t.end.licence}</p>
<p><a href="${REPO}">${t.nav.code}</a> <a href="${REPO}/issues">${t.end.problems}</a></p></div>
</footer>
${script}<script src="${base}site.js" defer></script>
</body>
</html>
`;
}

const SPOTS = ['runes', 'present', 'shaft', 'table', 'safe'];

function downloads(t, version) {
  const file = (system) =>
    `${REPO}/releases/download/v${version}/locked-in-the-workshop-${version}-${system}.zip`;
  const box = ({ name, button, size, steps: todo }, system) =>
    `<section><h3>${name}</h3><a class="button" href="${file(system)}">${button}</a><p class="small">${size}</p>${steps(todo)}</section>`;
  return `<div class="two">${box(t.download.windows, 'windows')}${box(t.download.other, 'mac-linux')}</div>`;
}

export const home = (t, version) =>
  page(t, {
    name: 'index',
    title: t.title,
    script: `<script type="application/json" id="toy">${JSON.stringify({ ...t.toy, elves: t.elves }).replaceAll('<', '\\u003c')}</script>\n`,
    body: (base) => `<main>
<section class="hero">
<div class="intro">
<h1>${t.hero.heading}</h1>
<p class="lead">${t.hero.lead}</p>
<p class="actions"><a class="button" href="#download">${t.hero.download}</a><a class="button quiet" href="manual.html">${t.hero.manual}</a></p>
<p class="small">${t.hero.facts}</p>
</div>
<div class="stage">
<div class="room">
<img src="${base}media/room.webp" width="1400" height="907" alt="${t.hero.roomAlt}">
${list(SPOTS, (id) => `<button type="button" class="spot ${id}" data-thing="${id}" aria-label="${t.toy.things[id]}"></button>`)}
</div>
<p class="try">${t.hero.tryIt}</p>
</div>
<div class="phone">
<p class="status"><span>${t.toy.connected}</span></p>
<div class="card" id="card" aria-live="polite"><h2>${t.toy.unseen.shaft[0]}</h2><p>${t.toy.unseen.shaft[1]}</p></div>
<p class="whose" id="whose">${t.toy.whose}</p>
<div class="picker" role="group" aria-labelledby="whose">${list(
      Object.entries(t.elves),
      ([id, [, name]]) =>
        `<button type="button" data-elf="${id}" style="--elf:var(--${id})" aria-pressed="false">${elf(id)}<span>${name}</span></button>`,
    )}</div>
</div>
</section>
<section class="film band">
<div class="words"><h2>${t.film.heading}</h2><p>${t.film.text}</p></div>
<div class="scroll"><video src="${base}media/play-${t.lang}.mp4" poster="${base}media/play-${t.lang}.jpg" width="1530" height="540" muted loop playsinline controls preload="none" data-play aria-label="${t.film.alt}"></video></div>
</section>
<section class="rooms band">
<h2>${t.rooms.heading}</h2><p>${t.rooms.text}</p>
<div class="gallery">${list(
      Object.entries(t.rooms.names),
      ([id, name]) =>
        `<img src="${base}media/${id}-${t.lang}.webp" width="1200" height="675" loading="lazy" alt="${name}">`,
    )}</div>
</section>
<section class="good band">
<h2>${t.good.heading}</h2>
<dl>${list(t.good.points, ([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`)}</dl>
</section>
<section class="download band" id="download">
<h2>${t.download.heading}</h2><p class="wide">${t.download.need}</p>
${downloads(t, version)}
<p class="small">${t.download.tested} <a href="manual.html#windows-warning">${t.download.warning}</a></p>
</section>
</main>`,
  });

export const manual = (t) => {
  const m = t.manual;
  const parts = [
    [
      'need',
      m.need.heading,
      () =>
        `<dl class="need">${list(m.need.items, ([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`)}</dl>`,
    ],
    [
      'start',
      m.start.heading,
      () => `${steps(m.start.windows)}<p>${m.start.other}</p><h3>${m.start.keysHeading}</h3>
<dl class="keys">${list(m.start.keys, ([key, text]) => `<div><dt><kbd>${key}</kbd></dt><dd>${text}</dd></div>`)}</dl><p>${m.start.sound}</p>`,
    ],
    [
      'join',
      m.join.heading,
      (base) =>
        `<img class="screen" src="${base}media/lobby-${t.lang}.webp" width="1200" height="675" loading="lazy" alt="${m.join.alt}">${steps(m.join.steps)}`,
    ],
    [
      'elves',
      m.elves.heading,
      () =>
        `<p>${m.elves.text}</p><ul class="elves">${list(
          Object.entries(t.elves),
          ([id, [color, name, skill]]) =>
            `<li style="--elf:var(--${id})">${elf(id)}<b>${name}</b><span class="color">${color}</span><span>${skill}</span></li>`,
        )}</ul>`,
    ],
    [
      'play',
      m.play.heading,
      (base) =>
        `<div class="phones">${list(
          m.play.phones,
          ([id, name, text]) =>
            `<figure><img src="${base}media/phone-${id}-${t.lang}.webp" width="480" height="960" loading="lazy" alt="${name}"><figcaption><b>${name}</b>${text}</figcaption></figure>`,
        )}</div><p>${m.play.done}</p><img class="screen" src="${base}media/map-${t.lang}.webp" width="1200" height="675" loading="lazy" alt="${m.play.mapAlt}">`,
    ],
    [
      'levels',
      m.levels.heading,
      () =>
        `<dl class="levels">${list(m.levels.items, ([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`)}</dl><p>${m.levels.note}</p>`,
    ],
    ['breaks', m.breaks.heading, () => list(m.breaks.text, (text) => `<p>${text}</p>`)],
    ['host', m.host.heading, () => `<ul>${list(m.host.items, (text) => `<li>${text}</li>`)}</ul>`],
    [
      'help',
      m.help.heading,
      () =>
        `<div class="connect"><h3>${m.help.connect.heading}</h3>${steps(m.help.connect.steps)}</div>${list(
          m.help.others,
          ([name, text, id]) =>
            `<details${id ? ` id="${id}"` : ''}><summary>${name}</summary><p>${text.replace('{issues}', `${REPO}/issues`)}</p></details>`,
        )}`,
    ],
  ];
  return page(t, {
    name: 'manual',
    title: `${m.title} – ${t.title}`,
    body: (base) => `<main class="paper">
<div class="cover"><h1>${m.title}</h1><p class="lead">${m.lead}</p><button type="button" class="button" id="print">${m.print}</button></div>
<nav class="contents" aria-label="${m.contents}">${list(parts, ([id, name]) => `<a href="#${id}">${name}</a>`)}</nav>
<div class="chapters">${list(parts, ([id, name, show]) => `<section id="${id}"><h2>${name}</h2>${show(base)}</section>`)}</div>
</main>`,
  });
};
