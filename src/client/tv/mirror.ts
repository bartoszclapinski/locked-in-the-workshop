import type { ElfId } from '../../shared/lobby/elves';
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
  ];
}

function roomElements(view: RoomView): HTMLElement[] {
  const room = textElement('tv-room', '');
  room.dataset.room = view.room.id;
  return [
    room,
    ...view.players.flatMap((player) =>
      playerElements(player, { tile: player.tile ? `${player.tile.x},${player.tile.y}` : '' }, view),
    ),
  ];
}

/** Writes every text of the screen into the hidden DOM mirror of the canvas, for screen readers and E2E tests. */
export function renderMirror(container: Element, view: TvScreen): void {
  container.replaceChildren(
    textElement('tv-language', strings[view.language].switchLanguage),
    textElement('tv-status', view.status),
    ...(view.scene === 'lobby' ? lobbyElements(view) : roomElements(view)),
  );
}
