import { DIRECTIONS, type Direction } from '../../shared/grid/direction';
import type { Language } from '../../shared/i18n/language';
import { onPress, setEnabled } from './pressButton';
import { strings } from './strings';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Points up; the button is rotated by the CSS. It has a shaft, because a rotated triangle alone seems to point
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

function createArrow(dir: Direction, onMove: (dir: Direction) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'arrow';
  button.dataset.testid = `arrow-${dir}`;
  button.dataset.dir = dir;
  button.append(arrowIcon());
  onPress(button, () => onMove(dir));
  return button;
}

/** Fills `container` with the four arrows and returns a function that updates them; they are made only once. */
export function createDpad(
  container: Element,
  onMove: (dir: Direction) => void,
): (language: Language, enabled: boolean) => void {
  const arrows = DIRECTIONS.map((dir) => ({ dir, button: createArrow(dir, onMove) }));
  container.append(...arrows.map(({ button }) => button));

  return (language, enabled) => {
    for (const { dir, button } of arrows) {
      button.ariaLabel = strings[language][`${dir}Arrow`];
      setEnabled(button, enabled);
    }
  };
}
