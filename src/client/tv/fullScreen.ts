/** Only the laptop itself has an F11 key; the browser of a TV opens the page with the address of the network. */
const LAPTOP = ['localhost', '127.0.0.1'];

export function needsReminder(hostname: string, isFullScreen: boolean): boolean {
  return LAPTOP.includes(hostname) && !isFullScreen;
}

/** Calls `onChange` at once and after every change. `fullScreen` asks for `(display-mode: fullscreen)`. */
export function watchFullScreen(
  hostname: string,
  fullScreen: Pick<MediaQueryList, 'matches' | 'addEventListener'>,
  onChange: (needed: boolean) => void,
): void {
  const tell = (): void => onChange(needsReminder(hostname, fullScreen.matches));
  tell();
  fullScreen.addEventListener('change', tell);
}
