import type { Language } from '../../shared/i18n/language';
import { ELF_IDS, type ElfId } from '../../shared/lobby/elves';
import { elfColors } from '../common/palette';
import { strings as elfNames } from '../common/strings';
import type { ElfRow } from './phoneScreens';
import { strings } from './strings';

const SVG = 'http://www.w3.org/2000/svg';

function textElement(className: string): HTMLElement {
  const el = document.createElement('span');
  el.className = className;
  return el;
}

/** The drawing from `index.html`, in the color of the nearest `--elf`. */
function elfPicture(): SVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'elf-picture');
  svg.setAttribute('viewBox', '0 0 60 78');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', '#elf');
  svg.append(use);
  return svg;
}

/**
 * Fills `container` with one button per elf and returns a function that updates them. The buttons are made only once:
 * a new one under a finger would lose the tap when somebody else chooses an elf at that moment.
 */
export function createElfList(
  container: Element,
  onChoose: (elf: ElfId) => void,
): (rows: readonly ElfRow[], language: Language, enabled: boolean) => void {
  const items = ELF_IDS.map((elf) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'elf';
    button.dataset.testid = `elf-${elf}`;
    button.style.setProperty('--elf', elfColors[elf].css);
    button.addEventListener('click', () => onChoose(elf));

    const name = textElement('elf-name');
    const skill = textElement('elf-skill');
    const texts = textElement('elf-texts');
    texts.append(name, skill);
    const owner = textElement('elf-owner');
    owner.dataset.testid = 'elf-owner';
    button.append(elfPicture(), texts, owner);
    container.append(button);
    return { elf, button, name, skill, owner };
  });

  return (rows, language, enabled) => {
    for (const { elf, button, name, skill, owner } of items) {
      const row = rows.find((other) => other.elf === elf);
      if (!row) continue;
      button.dataset.state = row.state;
      button.ariaPressed = String(row.state === 'mine');
      button.disabled = row.state === 'taken' || !enabled;
      name.textContent = elfNames[language][elf];
      skill.textContent = strings[language][`${elf}Skill`];
      owner.textContent = row.owner;
    }
  };
}
