import type { LobbyView } from './lobbyView';

function textElement(testId: string, text: string): HTMLElement {
  const el = document.createElement('p');
  el.dataset.testid = testId;
  el.textContent = text;
  return el;
}

/** Writes the lobby into the hidden DOM mirror of the canvas, for screen readers and E2E tests. */
export function renderMirror(container: Element, view: LobbyView): void {
  container.replaceChildren(
    textElement('tv-status', view.status),
    textElement('tv-notice', view.notice),
    textElement('tv-join-url', view.joinUrl ?? ''),
    textElement('tv-address', view.address),
    textElement('tv-room-code', view.codeLetters.join('')),
    textElement('tv-counter', view.counter),
    ...view.tiles.map((name) => textElement(name === null ? 'tv-empty' : 'tv-player', name ?? '')),
  );
}
