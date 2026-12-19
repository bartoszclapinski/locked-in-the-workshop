/** Calls `press` once for every press, at the touch and not at the release, however long it lasts. */
export function onPress(button: HTMLButtonElement, press: () => void): void {
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || button.disabled) return;
    press();
    // With the capture `lostpointercapture` comes after a release anywhere, for every finger separately.
    button.setPointerCapture(event.pointerId);
    button.dataset.pressed = '';
  });
  button.addEventListener('lostpointercapture', () => delete button.dataset.pressed);

  // Enter, Space and screen readers click without a pointer; the click after a tap has `detail` 1.
  button.addEventListener('click', (event) => {
    if (event.detail === 0) press();
  });
  // A held Enter would click again and again.
  button.addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
  });
}

/** A disabled button does not look pressed, even under a finger. */
export function setEnabled(button: HTMLButtonElement, enabled: boolean): void {
  button.disabled = !enabled;
  if (!enabled) delete button.dataset.pressed;
}
