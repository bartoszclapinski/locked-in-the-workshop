import type { Language } from '../../shared/i18n/language';
import { createLanguageSetting } from '../common/languageSetting';
import { wsUrl } from '../common/wsUrl';
import { canSubmit, type PhoneModel } from './phoneModel';
import { createPhoneSession } from './phoneSession';
import { strings } from './strings';

function find<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`missing element ${selector}`);
  return found;
}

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
const waiting = find('[data-testid="waiting"]');
const waitingName = find('[data-testid="waiting-name"]');
const waitingText = find('#waiting-text');

/** Writing an equal value would still move the cursor to the end. */
function setValue(input: HTMLInputElement, value: string): void {
  if (input.value !== value) input.value = value;
}

function render(model: PhoneModel, language: Language): void {
  const t = strings[language];
  document.documentElement.lang = language;
  document.title = t.title;
  languageButton.textContent = t.switchLanguage;
  title.textContent = t.title;
  codeLabel.textContent = t.codeLabel;
  nameLabel.textContent = t.nameLabel;
  joinButton.textContent = t.join;
  waitingText.textContent = t.waiting;
  statusEl.textContent = t[model.status];

  form.hidden = model.joinedName !== null;
  waiting.hidden = model.joinedName === null;
  waitingName.textContent = model.joinedName === null ? '' : t.greeting(model.joinedName);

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

const language = createLanguageSetting('phone', () => localStorage);
let shown: PhoneModel;

const session = createPhoneSession({
  url: wsUrl(location, 'phone'),
  createSocket: (url) => new WebSocket(url),
  search: location.search,
  onChange: (model) => {
    shown = model;
    render(shown, language.current);
  },
});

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
