import type { ElfId } from '../../shared/lobby/elves';
import { strings as elfNames } from '../common/strings';
import type { LobbyView } from './lobbyView';
import type { StartView, TvScreen } from './startView';
import { strings } from './strings';

function textElement(testId: string, text: string): HTMLElement {
  const el = document.createElement('p');
  el.dataset.testid = testId;
  el.textContent = text;
  return el;
}

function playerElements(name: string, elf: ElfId | null, ready: boolean, view: TvScreen): HTMLElement[] {
  const player = textElement('tv-player', name);
  player.dataset.elf = elf ?? '';
  player.dataset.ready = String(ready);
  return elf === null ? [player] : [player, textElement('tv-skill', elfNames[view.language][elf])];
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
        : playerElements(tile.name, tile.elf, tile.ready, view),
    ),
    textElement('tv-hint', view.hint),
  ];
}

function startElements(view: StartView): HTMLElement[] {
  return [
    textElement('tv-started', strings[view.language].started),
    ...view.players.flatMap(({ name, elf }) => playerElements(name, elf, true, view)),
  ];
}

/** Writes every text of the screen into the hidden DOM mirror of the canvas, for screen readers and E2E tests. */
export function renderMirror(container: Element, view: TvScreen): void {
  container.replaceChildren(
    textElement('tv-language', strings[view.language].switchLanguage),
    textElement('tv-status', view.status),
    ...(view.scene === 'lobby' ? lobbyElements(view) : startElements(view)),
  );
}
