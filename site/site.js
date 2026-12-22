{
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];

  // Polish visitors who come from outside get the Polish pages, unless they have chosen a language here before.
  const KEY = 'site-language';
  const remembered = (() => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return 'unknown';
    }
  })();
  const link = $('.language');
  link.addEventListener('click', () => {
    try {
      localStorage.setItem(KEY, link.lang);
    } catch {
      // The choice is only not remembered.
    }
  });
  const isFromHere = document.referrer.startsWith(location.origin);
  if (document.documentElement.lang === 'en' && remembered === null && !isFromHere) {
    if (navigator.language.startsWith('pl')) location.replace(link.href + location.hash);
  }

  // Films play only on the screen, and never for people who do not want motion.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const film of all('video')) film.controls = true;
  } else {
    const films = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (isIntersecting) target.play().catch(() => {});
        else target.pause();
      }
    });
    for (const film of all('video[data-play]')) films.observe(film);
  }

  // A link to an answer opens it, and paper has all answers.
  const openAnswer = () => {
    const answer = location.hash && document.getElementById(location.hash.slice(1));
    if (answer instanceof HTMLDetailsElement) answer.open = true;
  };
  addEventListener('hashchange', openAnswer);
  openAnswer();
  addEventListener('beforeprint', () => all('details').forEach((answer) => (answer.open = true)));
  $('#print')?.addEventListener('click', () => print());

  // The small safe on the first page: a taste of the Packing Room.
  const data = $('#toy');
  if (data) {
    const t = JSON.parse(data.textContent);
    const PLACES = { table: 1, runes: 2, present: 3, shaft: 4 };
    const SEES = { runes: 'runeReader', present: 'uvTorch', shaft: 'tiny' };
    const draw = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
    let code = draw();
    let elf = 'strongman';
    let thing = 'shaft';
    let typed = '';
    let isWrong = false;
    let isOpen = false;

    const make = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const button = (className, text, onClick) => {
      const node = make('button', className, text);
      node.type = 'button';
      node.addEventListener('click', onClick);
      return node;
    };
    const says = ([title, text]) => [make('h2', '', title), make('p', '', text)];

    const note = (place) => {
      const paper = make('p', 'note');
      paper.append(make('b', '', code[place - 1]), make('span', '', t.digit.replace('{n}', place)));
      return paper;
    };
    const helper = (id) => {
      const line = make('p', 'helper', t.only.replace('{elf}', t.elves[id][1]));
      line.style.setProperty('--elf', `var(--${id})`);
      return line;
    };
    const safe = () => {
      if (isOpen) {
        const again = () => {
          code = draw();
          typed = '';
          isOpen = false;
          thing = 'shaft';
          show();
        };
        return [...says(t.open), button('again', t.again, again)];
      }
      const slots = make('p', 'slots');
      for (let i = 0; i < 4; i++) slots.append(make('span', '', typed[i] ?? ''));
      const press = (key) => () => {
        isWrong = false;
        if (key === 'C') typed = '';
        else if (key !== 'OK') typed = (typed + key).slice(0, 4);
        else if (typed.length === 4) {
          isOpen = typed === code;
          isWrong = !isOpen;
          typed = '';
        }
        show();
        card.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
      };
      const keys = make('div', 'keys');
      for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK']) {
        const node = button('', key, press(key));
        node.dataset.key = key;
        if (key === 'C') node.ariaLabel = t.clear;
        keys.append(node);
      }
      const [title, text] = t.safe;
      return [make('h2', '', title), make('p', '', isWrong ? t.wrong : text), slots, keys];
    };

    const card = $('#card');
    const show = () => {
      const canSee = !SEES[thing] || SEES[thing] === elf;
      if (thing === 'safe') card.replaceChildren(...safe());
      else if (canSee) card.replaceChildren(...says(t.seen[thing]), note(PLACES[thing]));
      else card.replaceChildren(...says(t.unseen[thing]), helper(SEES[thing]));
      card.classList.toggle('paper-note', thing === 'table');
      for (const spot of all('.spot'))
        spot.setAttribute('aria-pressed', String(spot.dataset.thing === thing));
      for (const one of all('[data-elf]')) one.setAttribute('aria-pressed', String(one.dataset.elf === elf));
    };
    for (const spot of all('.spot')) {
      spot.addEventListener('click', () => {
        thing = spot.dataset.thing;
        isWrong = false;
        show();
      });
    }
    for (const one of all('[data-elf]')) {
      one.addEventListener('click', () => {
        elf = one.dataset.elf;
        show();
      });
    }
    show();
  }
}
