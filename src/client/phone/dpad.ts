import { DIRECTIONS, type Direction } from '../../shared/grid/direction';
import type { Language } from '../../shared/i18n/language';
import { onHold, setEnabled } from './pressButton';
import { strings } from './strings';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Points up; the CSS turns it to the corner of its arrow. It has a shaft, because a turned triangle alone seems to point
 * in any of three directions.
 */
function arrowIcon(): SVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'arrow-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(SVG, 'path');
  shape.setAttribute('d', 'M12 2 21 12H15V22H9V12H3Z');
  svg.append(shape);
  return svg;
}

export interface ArrowHandlers {
  /** A finger or the mouse on an arrow: it walks while held. `holder` names the pointer. */
  press(dir: Direction, holder: string): void;
  release(holder: string): void;
  /** A click without a pointer (Enter, a screen reader): exactly one step. */
  step(dir: Direction): void;
}

function createArrow(dir: Direction, on: ArrowHandlers): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'arrow';
  button.dataset.testid = `arrow-${dir}`;
  button.dataset.dir = dir;
  button.append(arrowIcon());
  onHold(button, {
    down: (pointerId) => on.press(dir, `pointer ${pointerId}`),
    up: (pointerId) => on.release(`pointer ${pointerId}`),
    click: () => on.step(dir),
  });
  return button;
}

/** Fills `container` with the four arrows and returns a function that updates them; they are made only once. */
export function createDpad(
  container: Element,
  on: ArrowHandlers,
): (language: Language, enabled: boolean) => void {
  const arrows = DIRECTIONS.map((dir) => ({ dir, button: createArrow(dir, on) }));
  container.append(...arrows.map(({ button }) => button));

  return (language, enabled) => {
    for (const { dir, button } of arrows) {
      button.ariaLabel = strings[language][`${dir}Arrow`];
      setEnabled(button, enabled);
    }
  };
}
