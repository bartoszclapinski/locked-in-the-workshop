import type { Toast } from '../../shared/game/gameState';
import type { PhoneView } from '../../shared/game/phoneView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { LEVELS } from '../../shared/lobby/level';
import { createLanguageSetting } from '../common/languageSetting';
import { levelLine } from '../common/levelLine';
import { elfColors } from '../common/palette';
import { strings as commonStrings } from '../common/strings';
import { wsUrl } from '../common/wsUrl';
import { createCard } from './card';
import { createDpad } from './dpad';
import { createElfList } from './elfList';
import { watchNetwork } from './networkEvents';
import { watchLeaving } from './pageEvents';
import { createKeypadScreen } from './keypadScreen';
import { directionOfKey, isActionKey, isCloseKey, isMagnifierKey, keypadKeyOf } from './padKeys';
import { canAct, canSubmit, screenOf, type PhoneModel, type PhoneScreen } from './phoneModel';
import { elfRows, startBlocker } from './phoneScreens';
import { createPhoneSession } from './phoneSession';
import { onPress, setEnabled } from './pressButton';
import { createSeatStorage, newPageId } from './seatStorage';
import { strings } from './strings';

function find<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`missing element ${selector}`);
  return found;
}

const main = find('main');
const statusEl = find('[data-testid="phone-status"]');
const languageButton = find<HTMLButtonElement>('[data-testid="language-button"]');
const form = find<HTMLFormElement>('[data-testid="join-form"]');
const title = find('#title');
const codeField = find('#code-field');
const codeLabel = find('#code-label');
const codeInput = find<HTMLInputElement>('#code');
const codeError = find('#code-error');
const nameLabel = find('#name-label');
const nameInput = find<HTMLInputElement>('#name');
const nameError = find('#name-error');
const formError = find('[data-testid="form-error"]');
const joinButton = find<HTMLButtonElement>('[data-testid="join-button"]');
const returning = find('[data-testid="returning"]');
const returningText = find('#returning-text');
const replaced = find('[data-testid="replaced"]');
const replacedText = find('#replaced-text');
const playHereButton = find<HTMLButtonElement>('[data-testid="play-here-button"]');
const choose = find('[data-testid="choose"]');
const chooseTitle = find('#choose-title');
const chooseText = find('#choose-text');
const chooseError = find('[data-testid="choose-error"]');
const readyButton = find<HTMLButtonElement>('[data-testid="ready-button"]');
const waiting = find('[data-testid="waiting"]');
const waitingName = find('[data-testid="waiting-name"]');
const waitingElf = find('[data-testid="waiting-elf"]');
const waitingSkill = find('#waiting-skill');
const changeButton = find<HTMLButtonElement>('[data-testid="change-button"]');
const games = find('[data-testid="games"]');
const gamesTitle = find('#games-title');
const playOnButton = find<HTMLButtonElement>('[data-testid="play-on"]');
const fromStartButton = find<HTMLButtonElement>('[data-testid="from-start"]');
const gameButtons = [
  [true, playOnButton],
  [false, fromStartButton],
] as const;
const levels = find('[data-testid="levels"]');
const levelsTitle = find('#levels-title');
const levelButtons = LEVELS.map(
  (level) => [level, find<HTMLButtonElement>(`[data-testid="level-${level}"]`)] as const,
);
const levelText = find('[data-testid="level"]');
const startBlockerText = find('[data-testid="start-blocker"]');
const startButton = find<HTMLButtonElement>('[data-testid="start-button"]');
const hostHint = find('[data-testid="host-hint"]');
const pad = find('[data-testid="pad"]');
const toastText = find('[data-testid="toast"]');
const actionButton = find<HTMLButtonElement>('[data-testid="action-button"]');
const magnifierButton = find<HTMLButtonElement>('[data-testid="magnifier-button"]');
const magnifierText = find('#magnifier-text');

const keypad = find('[data-testid="keypad"]');
const done = find('[data-testid="done"]');
const doneTitle = find('#done-title');
const doneText = find('#done-text');
const nextRoomButton = find<HTMLButtonElement>('[data-testid="next-room-button"]');
const nextRoomHint = find('[data-testid="next-room-hint"]');
const playAgainButton = find<HTMLButtonElement>('[data-testid="play-again-button"]');
const playAgainHint = find('[data-testid="play-again-hint"]');
const onTheWay = find('[data-testid="on-the-way"]');
const onTheWayTitle = find('#on-the-way-title');
const onTheWayText = find('#on-the-way-text');

const sections: Record<PhoneScreen, HTMLElement> = {
  form,
  returning,
  replaced,
  chooseElf: choose,
  lobby: waiting,
  pad,
  keypad,
  done,
  onTheWay,
};

/** A new screen, except the first, ignores taps for this long, so a double tap does not press what appears there. */
const NEW_SCREEN_PAUSE_MS = 400;
let shownScreen: PhoneScreen | null = null;
let pause: ReturnType<typeof setTimeout> | undefined;

function showScreen(screen: PhoneScreen): void {
  if (screen === shownScreen) return;
  const isFirst = shownScreen === null;
  shownScreen = screen;
  main.dataset.screen = screen;
  for (const [name, section] of Object.entries(sections)) {
    section.hidden = name !== screen;
    section.inert = !isFirst;
  }
  if (isFirst) return;
  clearTimeout(pause);
  pause = setTimeout(() => {
    for (const section of Object.values(sections)) section.inert = false;
  }, NEW_SCREEN_PAUSE_MS);
}

/** Writing an equal value would still move the cursor to the end. */
function setValue(input: HTMLInputElement, value: string): void {
  if (input.value !== value) input.value = value;
}

function render(model: PhoneModel, language: Language): void {
  const t = strings[language];
  showScreen(screenOf(model));
  document.documentElement.lang = language;
  document.title = t.title;
  languageButton.textContent = t.switchLanguage;
  title.textContent = t.title;
  codeLabel.textContent = t.codeLabel;
  nameLabel.textContent = t.nameLabel;
  joinButton.textContent = t.join;
  statusEl.textContent = t[model.status];
  returningText.textContent = t.returning;
  replacedText.textContent = t.replaced;
  playHereButton.textContent = t.playHere;
  playHereButton.disabled = model.status !== 'connected';

  renderForm(model, t);
  renderJoined(model, language);
}

function renderForm(model: PhoneModel, t: (typeof strings)[Language]): void {
  codeField.hidden = !model.askCode;
  setValue(codeInput, model.code);
  setValue(nameInput, model.name);
  joinButton.disabled = !canSubmit(model);

  const { error } = model;
  const errorPlace = error === 'wrongRoom' ? codeError : error === 'badName' ? nameError : formError;
  for (const place of [codeError, nameError, formError]) {
    place.textContent = error !== null && place === errorPlace ? t[error] : '';
  }
}

/** The choice, the waiting screen, the pad, the keypad, the end and the way to the next room. */
function renderJoined(model: PhoneModel, language: Language): void {
  const { view, joinedName } = model;
  if (view === null || joinedName === null) return;
  const t = strings[language];
  const { elf } = view;
  const enabled = canAct(model);

  chooseTitle.textContent = t.chooseTitle;
  chooseText.textContent = t.chooseText;
  updateElfList(elfRows(view, language), language, enabled);
  chooseError.textContent = model.error === null ? '' : t[model.error];
  readyButton.textContent = t.ready;
  readyButton.disabled = !enabled || elf === null;

  waitingName.textContent = t.greeting(joinedName);
  changeButton.textContent = t.changeElf;
  changeButton.disabled = !enabled;
  updateGames(view, t, enabled);
  // A saved game is played on only on its own level.
  const isPlayedOn = view.savedGame?.playOn === true;
  levels.hidden = !view.isHost || isPlayedOn;
  levelsTitle.textContent = t.levelHeading;
  for (const [level, button] of levelButtons) {
    button.textContent = commonStrings[language][level];
    button.setAttribute('aria-pressed', String(level === view.level));
    button.disabled = !enabled;
  }
  levelText.textContent = levelLine(view, language);
  levelText.hidden = view.isHost && !isPlayedOn;
  const blocker = view.isHost ? startBlocker(view, language) : '';
  startBlockerText.textContent = blocker;
  startBlockerText.hidden = blocker === '';
  startButton.textContent = t.start;
  startButton.hidden = !view.isHost;
  startButton.disabled = !enabled || !view.canStart;
  hostHint.textContent = t.hostWillStart(view.hostName);
  hostHint.hidden = view.isHost;

  updateCard(view, language, enabled);
  updateDpad(language, enabled);
  updateKeypad(view.closeUp, model.entry, language, enabled);
  toastText.textContent = model.toast === null ? '' : toastIn(model.toast, language);
  actionButton.textContent = t[view.action];
  setEnabled(actionButton, enabled);
  magnifierText.textContent = t.magnifier;
  setEnabled(magnifierButton, enabled);

  doneTitle.textContent = t.doneTitle;
  doneText.textContent = t.doneText;
  nextRoomButton.textContent = t.nextRoom;
  nextRoomButton.hidden = !view.hasNextRoom || !view.isHost;
  nextRoomButton.disabled = !enabled;
  nextRoomHint.textContent = t.hostCanOpenNextRoom(view.hostName);
  nextRoomHint.hidden = !view.hasNextRoom || view.isHost;
  playAgainButton.textContent = t.playAgain;
  playAgainButton.hidden = view.hasNextRoom || model.filmPlaying || !view.isHost;
  playAgainButton.disabled = !enabled;
  playAgainHint.textContent = t.hostCanPlayAgain(view.hostName);
  playAgainHint.hidden = view.hasNextRoom || model.filmPlaying || view.isHost;

  onTheWayTitle.textContent = t.onTheWayTitle;
  onTheWayText.textContent = t.onTheWayText;

  if (elf === null) {
    main.style.removeProperty('--elf');
    return;
  }
  main.style.setProperty('--elf', elfColors[elf].css);
  waitingElf.textContent = `${t[`${elf}Color`]} · ${commonStrings[language][elf]}`;
  waitingSkill.textContent = t[`${elf}Skill`];
}

/** The choice between the saved game and a new one; only the host has it, and only when there is a saved game. */
function updateGames(
  { isHost, savedGame }: PhoneView,
  t: (typeof strings)[Language],
  enabled: boolean,
): void {
  const isShown = isHost && savedGame !== undefined;
  games.hidden = !isShown;
  waiting.toggleAttribute('data-saved', isShown);
  gamesTitle.textContent = t.gameHeading;
  playOnButton.textContent = t.playOn;
  fromStartButton.textContent = t.fromStart;
  for (const [playOn, button] of gameButtons) {
    button.setAttribute('aria-pressed', String(playOn === savedGame?.playOn));
    button.disabled = !enabled;
  }
}

function toastIn({ text }: Toast, language: Language): string {
  return typeof text === 'string' ? strings[language][text] : localize(text, language);
}

const updateElfList = createElfList(find('#elf-list'), (elf) => session.chooseElf(elf));
const updateCard = createCard(find('#card'), () => session.closeCloseUp());
const updateDpad = createDpad(find('#dpad'), {
  press: (dir, holder) => session.pressArrow(dir, holder),
  release: (holder) => session.releaseArrow(holder),
  step: (dir) => session.move(dir),
});
const updateKeypad = createKeypadScreen(
  keypad,
  (key) => session.pressKey(key),
  () => session.closeCloseUp(),
);
const language = createLanguageSetting('phone', () => localStorage);
let shown: PhoneModel;

const session = createPhoneSession({
  url: wsUrl(location, 'phone'),
  createSocket: (url) => new WebSocket(url),
  search: location.search,
  seats: createSeatStorage(() => localStorage, newPageId()),
  onChange: (model) => {
    shown = model;
    render(shown, language.current);
  },
  // Checked at every call: an iPhone has none, and a test may replace it after the page has loaded.
  vibrate: (ms) => {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  },
});

watchNetwork({ window, document }, { gone: () => session.networkGone(), back: () => session.networkBack() });
// A finger or a key held there will not be released on this page.
watchLeaving({ window, document }, () => session.stopWalk());
languageButton.addEventListener('click', () => {
  language.toggle();
  render(shown, language.current);
});
nameInput.addEventListener('input', () => session.typeName(nameInput.value));
codeInput.addEventListener('input', () => session.typeCode(codeInput.value));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  session.submit();
});
playHereButton.addEventListener('click', () => session.playHere());
readyButton.addEventListener('click', () => session.setReady(true));
changeButton.addEventListener('click', () => session.setReady(false));
for (const [level, button] of levelButtons) {
  button.addEventListener('click', () => session.chooseLevel(level));
}
for (const [playOn, button] of gameButtons) {
  button.addEventListener('click', () => session.chooseGame(playOn));
}
startButton.addEventListener('click', () => session.start());
nextRoomButton.addEventListener('click', () => session.nextRoom());
playAgainButton.addEventListener('click', () => session.playAgain());
onPress(actionButton, () => session.pressAction());
onPress(magnifierButton, () => session.pressMagnifier());
// A long press would open the menu of the browser.
find('#controls').addEventListener('contextmenu', (event) => event.preventDefault());

/** Without a mouse Enter is the only way to press the language and "Close". */
const keepsEnter = (): boolean => document.activeElement?.matches('[data-keeps-enter]') ?? false;

/** What the key does on the pad; `null` = it belongs to the browser. */
function pressOfKey(event: KeyboardEvent): (() => void) | null {
  const dir = directionOfKey(event);
  if (dir !== null) return () => session.pressArrow(dir, `key ${event.code}`);
  if (isActionKey(event)) return () => session.pressAction();
  if (isCloseKey(event)) return () => session.closeCloseUp();
  if (isMagnifierKey(event) && !keepsEnter()) return () => session.pressMagnifier();
  return null;
}

/** What the key does on the keypad; `null` = it belongs to the browser. */
function pressOfKeypadKey(event: KeyboardEvent): (() => void) | null {
  if (isCloseKey(event)) return () => session.closeCloseUp();
  // Otherwise the page would scroll, or Space would click the focused button.
  if (directionOfKey(event) !== null || isActionKey(event)) return () => {};
  const key = keypadKeyOf(event);
  if (key === null || (key === 'ok' && keepsEnter())) return null;
  return () => session.pressKey(key);
}

const keysOfScreen = new Map<PhoneScreen | null, typeof pressOfKey>([
  ['pad', pressOfKey],
  ['keypad', pressOfKeypadKey],
]);

// For a computer: the keys work wherever the focus is, but only on the pad and on the keypad.
window.addEventListener('keydown', (event) => {
  if (shownScreen === null) return;
  const press = keysOfScreen.get(shownScreen)?.(event) ?? null;
  if (press === null) return;
  // Escape also leaves the full screen.
  if (!isCloseKey(event)) event.preventDefault();
  // `inert` stops taps on a new screen, but not this listener.
  if (event.repeat || sections[shownScreen].inert) return;
  press();
});
window.addEventListener('keyup', (event) => {
  // Every key, also with a modifier and on any screen: a walk must end at its release.
  session.releaseArrow(`key ${event.code}`);
  // Some browsers click the focused button at the release of Space, although its `keydown` was cancelled.
  if (keysOfScreen.has(shownScreen) && isActionKey(event)) event.preventDefault();
});
