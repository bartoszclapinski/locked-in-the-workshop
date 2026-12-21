/**
 * Keeps the screen on, because nobody touches the laptop during the game. Asks now and every time the page is visible
 * again: the browser itself ends it when the page is hidden. A browser that cannot or refuses changes nothing.
 */
export function keepScreenOn(
  wakeLock: Pick<WakeLock, 'request'> | undefined,
  page: Pick<Document, 'visibilityState' | 'addEventListener'>,
): void {
  if (wakeLock === undefined) return;
  const ask = (): void => {
    if (page.visibilityState !== 'visible') return;
    // Refused, e.g. on battery: the screen then follows the settings of the laptop.
    wakeLock.request('screen').catch(() => {});
  };
  ask();
  page.addEventListener('visibilitychange', ask);
}
