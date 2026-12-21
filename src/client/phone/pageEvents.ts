interface LeavingEvents {
  readonly window: EventTarget;
  readonly document: EventTarget & { readonly visibilityState: DocumentVisibilityState };
}

/** The page is hidden or its window has lost the focus: a held finger or key will not be released here. */
export function watchLeaving({ window, document }: LeavingEvents, left: () => void): void {
  window.addEventListener('blur', () => left());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') left();
  });
}
