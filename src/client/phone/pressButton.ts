export interface Hold {
  /** A finger or the mouse touches the button; its capture is already set. */
  down(pointerId: number): void;
  /** That pointer is up or its touch was cancelled, wherever it is now. */
  up(pointerId: number): void;
  /** Enter, Space and screen readers click without a pointer. */
  click(): void;
}

/** Reports the touch and the release of every pointer separately, and a click without a pointer. */
export function onHold(button: HTMLButtonElement, hold: Hold): void {
  let newest: number | null = null;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || button.disabled) return;
    // With the capture `lostpointercapture` comes after a release anywhere, for every finger separately. Without it
    // no release would ever come, so nothing may start.
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    newest = event.pointerId;
    button.dataset.pressed = '';
    hold.down(event.pointerId);
  });
  button.addEventListener('lostpointercapture', (event) => {
    if (event.pointerId === newest) {
      newest = null;
      delete button.dataset.pressed;
    }
    hold.up(event.pointerId);
  });

  // The click after a tap has `detail` 1.
  button.addEventListener('click', (event) => {
    if (event.detail === 0) hold.click();
  });
  // A held Enter would click again and again.
  button.addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
  });
}

/** Calls `press` once for every press, at the touch and not at the release, however long it lasts. */
export function onPress(button: HTMLButtonElement, press: () => void): void {
  onHold(button, { down: press, up: () => {}, click: press });
}

/** A disabled button does not look pressed, even under a finger. */
export function setEnabled(button: HTMLButtonElement, enabled: boolean): void {
  button.disabled = !enabled;
  if (!enabled) delete button.dataset.pressed;
}
