const SVG = 'http://www.w3.org/2000/svg';

/** The drawing from `index.html`, in the color of the nearest `--elf`. */
export function elfPicture(): SVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'elf-picture');
  svg.setAttribute('viewBox', '0 0 60 78');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', '#elf');
  svg.append(use);
  return svg;
}
