import type { CloseUpView, PhoneView } from '../../shared/game/phoneView';
import type { PlateView } from '../../shared/game/plates';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import type { CloseUpLine, CodeDigit } from '../../shared/rooms/closeUps';
import { elfColors } from '../common/palette';
import { strings as elfNames } from '../common/strings';
import { elfPicture } from './elfPicture';
import { cardKind } from './phoneScreens';
import { onPress, setEnabled } from './pressButton';
import { strings } from './strings';

/** The signs on the rune board. Everybody sees them, also on the TV, so they are not in the room file. */
const RUNES = '◆ ○ ▲ ▼ ◆ ··';

export function element(tag: string, className: string, testId?: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (testId !== undefined) el.dataset.testid = testId;
  return el;
}

/**
 * Fills `root` with the card above the buttons and returns a function that updates it. The size of the card never
 * depends on what is in it, so the buttons below do not move.
 */
export function createCard(
  root: HTMLElement,
  onClose: () => void,
): (view: PhoneView, language: Language, enabled: boolean) => void {
  const around = createAround();
  const item = createItem();
  const dark = createDark();
  const plate = createPlate();
  const closeUp = createCloseUp(onClose);
  root.append(around.root, dark.root, item.root, plate.root, closeUp.root);

  return (view, language, enabled) => {
    const kind = cardKind(view);
    root.dataset.kind = kind;
    root.dataset.look = view.closeUp?.look ?? '';
    root.toggleAttribute('data-open', view.closeUp?.open ?? false);
    // The same object has other colors for the one who finds its digit.
    root.toggleAttribute('data-digit', (view.closeUp?.digit ?? null) !== null);
    around.root.hidden = kind !== 'nearby' && kind !== 'empty';
    dark.root.hidden = kind !== 'dark';
    item.root.hidden = kind !== 'carrying' && kind !== 'itemHere';
    plate.root.hidden = kind !== 'plate';
    closeUp.root.hidden = kind !== 'closeUp';
    around.update(view, language);
    dark.update(language);
    item.update(view, language);
    if (view.plate !== null) plate.update(view.plate, language);
    if (view.closeUp !== null) closeUp.update(view.closeUp, language);
    closeUp.setEnabled(enabled);
  };
}

/** What is next to the elf, and what the elf can do. */
function createAround() {
  const root = element('div', 'card-content');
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
  root.append(heading, nearbyName, privateTitle, hint, ownElf);

  const update = ({ elf, nearby }: PhoneView, language: Language): void => {
    const t = strings[language];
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
  return { root, update };
}

/** Why the phone names nothing, although there may be something next to the elf. */
function createDark() {
  const root = element('div', 'card-content', 'dark');
  const title = element('h1', 'card-title', 'dark-title');
  const text = element('p', 'card-text', 'dark-text');
  root.append(title, text);

  const update = (language: Language): void => {
    title.textContent = strings[language].darkTitle;
    text.textContent = strings[language].darkText;
  };
  return { root, update };
}

/** The item in the hands of the elf, with its private label, or the one that lies under the elf. */
function createItem() {
  const root = element('div', 'card-content', 'item');
  const heading = element('p', 'card-heading');
  const name = element('h1', 'card-title item-name', 'item-name');
  const label = element('p', 'item-label', 'item-label');
  const text = element('p', 'card-text', 'item-text');
  const alsoNearby = element('p', 'card-text item-nearby', 'item-nearby');
  root.append(heading, name, label, text, alsoNearby);

  const update = ({ carrying, itemHere, nearby }: PhoneView, language: Language): void => {
    const t = strings[language];
    const shownName = carrying?.name ?? itemHere;
    const shownLabel = carrying?.label ?? null;
    heading.textContent = carrying === null ? t.itemHereHeading : t.carryingHeading;
    name.textContent = shownName === null ? '' : localize(shownName, language);
    label.textContent = shownLabel === null ? '' : localize(shownLabel, language);
    label.hidden = shownLabel === null;
    if (carrying === null) text.textContent = t.itemHereHint;
    else text.textContent = shownLabel === null ? t.carryingHint : t.labelHint;
    alsoNearby.textContent = nearby === null ? '' : t.alsoNearby(localize(nearby, language));
    alsoNearby.hidden = nearby === null;
  };
  return { root, update };
}

/** What to do on a pressure plate, with one square for every plate that is needed. */
function createPlate() {
  const root = element('div', 'card-content', 'plate');
  const title = element('h1', 'card-title', 'plate-title');
  const text = element('p', 'card-text', 'plate-text');
  const squares = element('div', 'plate-squares', 'plate-squares');
  squares.ariaHidden = 'true';
  root.append(title, text, squares);

  const update = ({ occupied, needed, goneOut }: PlateView, language: Language): void => {
    const t = strings[language];
    title.textContent = goneOut ? t.goneOutTitle : t.plateTitle;
    text.textContent = goneOut ? t.goneOutText : t.plateText;
    squares.replaceChildren(
      ...Array.from({ length: needed }, (_, i) =>
        element('span', i < occupied ? 'plate-square plate-square-full' : 'plate-square'),
      ),
    );
  };
  return { root, update };
}

function createCloseUp(onClose: () => void) {
  const root = element('div', 'card-content', 'close-up');
  const runes = element('p', 'runes');
  runes.textContent = RUNES;
  runes.ariaHidden = 'true';
  const title = element('h1', 'card-title', 'close-up-title');
  const lines = element('div', 'close-up-lines');
  const digit = element('p', 'digit', 'close-up-digit');
  const dots = element('div', 'digit-dots');
  dots.ariaHidden = 'true';
  const place = element('p', 'digit-place');
  const placeBox = element('div', 'digit-place-box');
  placeBox.append(dots, place);
  const digitBox = element('div', 'digit-box');
  digitBox.append(digit, placeBox);
  const helperColor = element('span', 'helper-color');
  const helper = element('div', 'helper', 'close-up-helper');
  helper.append(elfPicture(), helperColor);
  const closeButton = createCloseButton('close-button', onClose);
  const bottom = element('div', 'close-up-bottom');
  bottom.append(digitBox, helper, closeButton);
  root.append(runes, title, lines, bottom);

  const updateDigit = (code: CodeDigit | null, language: Language): void => {
    digitBox.hidden = code === null;
    digit.textContent = code === null ? '' : String(code.value);
    place.textContent = code === null ? '' : strings[language].digitPlace(code.place, code.of);
    dots.replaceChildren(...(code === null ? [] : digitDots(code)));
  };
  const update = (closeUp: CloseUpView, language: Language): void => {
    runes.hidden = closeUp.look !== 'runeBoard';
    title.textContent = localize(closeUp.title, language);
    lines.replaceChildren(...closeUp.lines.map((line) => lineElement(line, language)));
    updateDigit(closeUp.digit, language);
    helper.hidden = closeUp.helper === null;
    if (closeUp.helper !== null) {
      helper.style.setProperty('--elf', elfColors[closeUp.helper].css);
      helperColor.textContent = strings[language][`${closeUp.helper}Color`];
    }
    closeButton.textContent = strings[language].close;
  };
  return { root, update, setEnabled: (enabled: boolean) => setEnabled(closeButton, enabled) };
}

/** The caller writes its text. */
export function createCloseButton(testId: string, onClose: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'close-button';
  button.dataset.testid = testId;
  button.dataset.keepsEnter = '';
  onPress(button, onClose);
  return button;
}

export function lineElement({ text, crossedOut }: CloseUpLine, language: Language): HTMLElement {
  const line = element(crossedOut ? 's' : 'p', 'close-up-line', 'close-up-line');
  line.textContent = localize(text, language);
  return line;
}

/** One dot for every digit of the code, with the place of this one filled. */
function digitDots({ place, of }: CodeDigit): HTMLElement[] {
  return Array.from({ length: of }, (_, i) =>
    element('span', i + 1 === place ? 'digit-dot digit-dot-here' : 'digit-dot'),
  );
}
