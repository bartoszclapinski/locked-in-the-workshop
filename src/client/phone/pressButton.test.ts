import { describe, expect, it } from 'vitest';
import { onHold, onPress } from './pressButton';

/** The part of a button that `onHold` uses. */
class FakeButton extends EventTarget {
  disabled = false;
  dataset: Record<string, string> = {};
  captured: number[] = [];
  refusesCapture = false;
  setPointerCapture(pointerId: number): void {
    if (this.refusesCapture) throw new Error('no such pointer');
    this.captured.push(pointerId);
  }
  /** The browser releases the capture of this pointer: the finger is up or the touch was cancelled. */
  lose(pointerId: number): void {
    this.dispatchEvent(Object.assign(new Event('lostpointercapture'), { pointerId }));
  }
  pointerDown(pointerId: number, button = 0): void {
    this.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId, button }));
  }
  click(detail: number): void {
    this.dispatchEvent(Object.assign(new Event('click'), { detail }));
  }
  get isPressed(): boolean {
    return 'pressed' in this.dataset;
  }
}

function held() {
  const button = new FakeButton();
  const calls: string[] = [];
  onHold(button as unknown as HTMLButtonElement, {
    down: (id) => calls.push(`down ${id} captured ${button.captured.includes(id)}`),
    up: (id) => calls.push(`up ${id}`),
    click: () => calls.push('click'),
  });
  return { button, calls };
}

describe('a held button', () => {
  it('captures the pointer before the press, and is released with the capture', () => {
    const { button, calls } = held();
    button.pointerDown(1);
    expect(calls).toEqual(['down 1 captured true']);
    expect(button.isPressed).toBe(true);
    button.lose(1);
    expect(calls).toEqual(['down 1 captured true', 'up 1']);
    expect(button.isPressed).toBe(false);
  });

  it('does nothing when disabled, for another mouse button, or when the capture fails', () => {
    const { button, calls } = held();
    button.pointerDown(1, 1);
    button.disabled = true;
    button.pointerDown(2);
    button.disabled = false;
    button.refusesCapture = true;
    button.pointerDown(3);
    expect(calls).toEqual([]);
    expect(button.isPressed).toBe(false);
  });

  it('stays pressed while the newest finger is on it', () => {
    const { button } = held();
    button.pointerDown(1);
    button.pointerDown(2);
    button.lose(1);
    expect(button.isPressed).toBe(true);
    button.lose(2);
    expect(button.isPressed).toBe(false);
  });

  it('is clicked only by a click without a pointer', () => {
    const { button, calls } = held();
    button.click(1);
    expect(calls).toEqual([]);
    button.click(0);
    expect(calls).toEqual(['click']);
  });
});

describe('a pressed button', () => {
  it('is pressed once at the touch and once at a click without a pointer', () => {
    const button = new FakeButton();
    let presses = 0;
    onPress(button as unknown as HTMLButtonElement, () => (presses += 1));
    button.pointerDown(1);
    button.lose(1);
    button.click(1);
    expect(presses).toBe(1);
    button.click(0);
    expect(presses).toBe(2);
  });
});
