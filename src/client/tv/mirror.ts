import type { LobbyView } from './lobbyView';
import { strings } from './strings';

function textElement(testId: string, text: string): HTMLElement {
  const el = document.createElement('p');
  el.dataset.testid = testId;
  el.textContent = text;
  return el;
}

/** Writes every text of the lobby into the hidden DOM mirror of the canvas, for screen readers and E2E tests. */
export function renderMirror(container: Element, view: LobbyView): void {
  const t = strings[view.language];
  const howToJoin =
    view.joinUrl === null ? [] : [textElement('tv-go-to', t.goTo), textElement('tv-type-code', t.typeCode)];
  container.replaceChildren(
    textElement('tv-language', t.switchLanguage),
    textElement('tv-tagline', t.tagline),
    textElement('tv-title', t.title),
    textElement('tv-description', t.description),
    textElement('tv-status', view.status),
    textElement('tv-notice', view.notice),
    textElement('tv-join-url', view.joinUrl ?? ''),
    ...howToJoin,
    textElement('tv-address', view.address),
    textElement('tv-room-code', view.codeLetters.join('')),
    textElement('tv-elves', t.elves),
    textElement('tv-counter', view.counter),
    ...view.tiles.map((name) =>
      name === null ? textElement('tv-empty', t.emptyPlace) : textElement('tv-player', name),
    ),
  );
}
