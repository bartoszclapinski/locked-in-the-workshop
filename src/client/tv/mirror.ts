import type { TvPlateGroup } from '../../shared/game/plates';
import type { TvItem, TvObject } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import type { ElfId } from '../../shared/lobby/elves';
import { timeText, type DoneView } from './doneView';
import type { EndingView } from './endingView';
import type { FactoryView } from './factoryView';
import { WISHES_MS, shotAt } from './film/filmTimes';
import type { FilmView } from './filmView';
import { clockSeconds } from './hudView';
import type { LobbyView } from './lobbyView';
import type { RoomView, TvScreen } from './roomView';
import { secondLine } from './secondLine';
import { strings } from './strings';

function textElement(testId: string, text: string): HTMLElement {
  const el = document.createElement('p');
  el.dataset.testid = testId;
  el.textContent = text;
  return el;
}

/** `data` becomes the `data-*` attributes of the player. */
function playerElements(
  { name, elf, connected }: { name: string; elf: ElfId | null; connected: boolean },
  data: Record<string, string>,
  view: TvScreen,
): HTMLElement[] {
  const player = textElement('tv-player', name);
  Object.assign(player.dataset, { elf: elf ?? '', connected: String(connected), ...data });
  const line = secondLine(view.language, { elf, connected });
  return line === '' ? [player] : [player, textElement('tv-skill', line)];
}

function lobbyElements(view: LobbyView): HTMLElement[] {
  const t = strings[view.language];
  const howToJoin =
    view.joinUrl === null ? [] : [textElement('tv-go-to', t.goTo), textElement('tv-type-code', t.typeCode)];
  return [
    textElement('tv-tagline', t.tagline),
    textElement('tv-title', t.title),
    textElement('tv-description', t.description),
    textElement('tv-notice', view.notice),
    textElement('tv-join-url', view.joinUrl ?? ''),
    ...howToJoin,
    textElement('tv-address', view.address),
    textElement('tv-room-code', view.codeLetters.join('')),
    textElement('tv-elves', t.elves),
    textElement('tv-counter', view.counter),
    ...view.tiles.flatMap((tile) =>
      tile === null
        ? [textElement('tv-empty', t.emptyPlace)]
        : playerElements(tile, { ready: String(tile.ready) }, view),
    ),
    textElement('tv-hint', view.hint),
    textElement('tv-level', view.level),
    textElement('tv-full-screen', view.fullScreen),
    musicKeyElement(view),
  ];
}

function musicKeyElement({ musicKey, musicOn }: LobbyView): HTMLElement {
  const key = textElement('tv-music-key', musicKey);
  key.dataset.music = musicOn ? 'on' : 'off';
  return key;
}

const tileText = ({ x, y }: Tile): string => `${x},${y}`;

/** `data-sign` is there only for an object with a sign at this moment. */
function objectElement({ id, look, sign, tiles, open }: TvObject): HTMLElement {
  const object = textElement('tv-object', '');
  Object.assign(object.dataset, { id, look, tiles: tiles.map(tileText).join(' '), open: String(open) });
  if (sign !== undefined) object.dataset.sign = sign;
  return object;
}

function plateElements({ plates }: TvPlateGroup, group: number): HTMLElement[] {
  return plates.map(({ tile, state }) => {
    const plate = textElement('tv-plate', '');
    Object.assign(plate.dataset, { group: String(group), tile: tileText(tile), state });
    return plate;
  });
}

/** `data-at` is a tile (`3,4`), `elf:tiny` or `object:table`. */
function itemElement({ look, color, hasLabel, at }: TvItem): HTMLElement {
  const item = textElement('tv-item', '');
  const place = 'tile' in at ? tileText(at.tile) : 'elf' in at ? `elf:${at.elf}` : `object:${at.object}`;
  Object.assign(item.dataset, { look, color: color ?? '', label: String(hasLabel), at: place });
  return item;
}

function doneElements({ heading, title, result, total, saved, again, elves }: DoneView): HTMLElement[] {
  const dots = elves.map((elf) => {
    const dot = textElement('tv-done-dot', '');
    dot.dataset.elf = elf;
    return dot;
  });
  return [
    textElement('tv-done-heading', heading),
    textElement('tv-done-title', title),
    textElement('tv-done-result', result),
    ...(total === '' ? [] : [textElement('tv-done-total', total)]),
    ...dots,
    ...(saved === '' ? [] : [textElement('tv-done-saved', saved)]),
    textElement('tv-done-again', again),
  ];
}

/** As the canvas: number, name and safe are not there while the status is. Nothing reads out the timer every second. */
function hudElements({ hud, clock, status }: RoomView): HTMLElement[] {
  const timer = textElement('tv-timer', timeText(clockSeconds(clock, performance.now())));
  timer.ariaLive = 'off';
  if (status !== '') return [timer];
  const safe = hud.safe === null ? [] : [textElement('tv-safe', hud.safe.text)];
  for (const el of safe) el.dataset.safe = hud.safe?.open ? 'open' : 'locked';
  return [textElement('tv-room-number', hud.number), textElement('tv-room-name', hud.name), ...safe, timer];
}

function roomElements(view: RoomView): HTMLElement[] {
  const room = textElement('tv-room', '');
  room.dataset.room = view.room.id;
  if (view.dark) room.dataset.dark = 'true';
  return [
    room,
    ...hudElements(view),
    ...view.objects.map(objectElement),
    ...view.plates.flatMap(plateElements),
    ...view.items.map(itemElement),
    ...view.players.flatMap((player) =>
      playerElements(
        player,
        { tile: player.tile ? tileText(player.tile) : '', looking: String(player.looking) },
        view,
      ),
    ),
    ...view.feedLines.map(({ label }) => textElement('tv-feed-line', label)),
    ...view.plateLines.map(({ label, value }) => textElement('tv-plates-line', `${label} ${value}`.trim())),
    ...(view.done === null ? [] : doneElements(view.done)),
  ];
}

function factoryElements({ title, floors, elves, sentence }: FactoryView): HTMLElement[] {
  return [
    textElement('tv-map-title', title),
    ...floors.flatMap(({ name, rooms }) => [
      textElement('tv-map-floor', name),
      ...rooms.map((room) => {
        const el = textElement('tv-map-room', room.name);
        el.dataset.state = room.state;
        return el;
      }),
    ]),
    ...elves.map(({ elf, connected }) => {
      const el = textElement('tv-map-elf', '');
      Object.assign(el.dataset, { elf, connected: String(connected) });
      return el;
    }),
    textElement('tv-map-next', sentence),
  ];
}

/** `data-shot` is the shot of this moment; `main.ts` makes the mirror again whenever it changes. */
function filmElements({ startedAt, wishes }: FilmView): HTMLElement[] {
  const ms = performance.now() - startedAt;
  const film = textElement('tv-film', '');
  film.dataset.shot = shotAt(ms);
  return ms < WISHES_MS ? [film] : [film, textElement('tv-film-wishes', wishes)];
}

function endingElements(view: EndingView): HTMLElement[] {
  return [
    ...doneElements(view),
    ...view.sentences.map((sentence) => textElement('tv-ending-line', sentence)),
  ];
}

function sceneElements(view: TvScreen): HTMLElement[] {
  switch (view.scene) {
    case 'lobby':
      return lobbyElements(view);
    case 'room':
      return roomElements(view);
    case 'map':
      return factoryElements(view);
    case 'film':
      return filmElements(view);
    case 'ending':
      return endingElements(view);
  }
}

/** Writes every text of the screen into the hidden DOM mirror of the canvas, for screen readers and E2E tests. */
export function renderMirror(container: Element, view: TvScreen): void {
  container.replaceChildren(
    textElement('tv-language', strings[view.language].switchLanguage),
    textElement('tv-status', view.status),
    textElement('tv-sound-line', view.soundLine),
    ...sceneElements(view),
  );
}
