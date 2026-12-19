import type { PhoneView } from '../../shared/game/phoneView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { strings as elfNames } from '../common/strings';
import { elfPicture } from './elfPicture';
import { cardKind } from './phoneScreens';
import { strings } from './strings';

function element(tag: string, className: string, testId?: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (testId !== undefined) el.dataset.testid = testId;
  return el;
}

/**
 * Fills `root` with the card above the buttons and returns a function that updates it. The size of the card never
 * depends on what is in it, so the buttons below do not move.
 */
export function createCard(root: HTMLElement): (view: PhoneView, language: Language) => void {
  const heading = element('p', 'card-heading');
  const nearbyName = element('h1', 'card-title card-name', 'nearby');
  const privateTitle = element('h1', 'card-title');
  const hint = element('p', 'card-text');
  const elfLabel = element('p', 'elf-label', 'pad-elf');
  const skill = element('p', 'card-text');
  const elfTexts = element('div', 'card-elf-texts');
  elfTexts.append(elfLabel, skill);
  const ownElf = element('div', 'card-elf');
  ownElf.append(elfPicture(), elfTexts);
  const around = element('div', 'card-content');
  around.append(heading, nearbyName, privateTitle, hint, ownElf);
  root.append(around);

  return (view, language) => {
    const t = strings[language];
    const { elf, nearby } = view;
    root.dataset.kind = cardKind(view);
    heading.textContent = t.nearbyHeading;
    nearbyName.textContent = nearby === null ? '' : localize(nearby, language);
    privateTitle.textContent = t.privateTitle;
    hint.textContent = nearby === null ? t.privateHint : t.nearbyHint;
    heading.hidden = nearbyName.hidden = nearby === null;
    privateTitle.hidden = nearby !== null;
    if (elf === null) return;
    elfLabel.textContent = `${t[`${elf}Color`]} · ${elfNames[language][elf]}`;
    skill.textContent = t[`${elf}Skill`];
  };
}
