interface PageEvents {
  readonly window: EventTarget;
  readonly document: EventTarget & { readonly visibilityState: DocumentVisibilityState };
}

/**
 * What the browser knows about the connection before the socket does. A phone that was locked or lost its Wi-Fi often
 * has a dead socket that still looks open, so a page that is visible again also counts as `back`.
 */
export function watchNetwork(
  { window, document }: PageEvents,
  on: { gone: () => void; back: () => void },
): void {
  window.addEventListener('offline', () => on.gone());
  window.addEventListener('online', () => on.back());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') on.back();
  });
}
