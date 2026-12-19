import type { ErrorCode } from '../../shared/protocol';

// Player-facing phone texts; `strings[language]` is the table of one language.
const plErrors: Record<ErrorCode, string> = {
  wrongRoom: 'To nie ten kod. Przepisz 4 litery z telewizora.',
  badName: 'Wpisz imię, najwyżej 12 znaków.',
  roomFull: 'W warsztacie nie ma już miejsca. Gdy ktoś wyjdzie, spróbuj jeszcze raz.',
  alreadyJoined: 'Ten telefon jest już w warsztacie.',
  badMessage: 'Coś poszło nie tak. Odśwież stronę i spróbuj jeszcze raz.',
  elfTaken: 'Ktoś był szybszy. Wybierz innego elfa.',
  cannotStart: 'Jeszcze nie wszyscy są gotowi.',
  gameStarted: 'Elfy już grają. Gdy skończą, spróbuj jeszcze raz.',
  notAllowed: 'Teraz nie można tego zrobić.',
};

const enErrors: Record<ErrorCode, string> = {
  wrongRoom: 'That is not the code. Copy the 4 letters from the TV.',
  badName: 'Type your name, 12 characters at most.',
  roomFull: 'The workshop is full. When someone leaves, try again.',
  alreadyJoined: 'This phone is already in the workshop.',
  badMessage: 'Something went wrong. Reload the page and try again.',
  elfTaken: 'Somebody was faster. Choose another elf.',
  cannotStart: 'Not everyone is ready yet.',
  gameStarted: 'The elves are already playing. When they finish, try again.',
  notAllowed: 'You cannot do that right now.',
};

const pl = {
  title: 'Zamknięci w Warsztacie',
  connecting: 'Łączenie…',
  connected: 'Połączono',
  disconnected: 'Brak połączenia – próbuję ponownie…',
  nameLabel: 'Twoje imię',
  codeLabel: 'Kod z telewizora',
  join: 'Dołącz',
  greeting: (name: string) => `Cześć, ${name}!`,
  waiting: 'Jesteś w warsztacie. Patrz na telewizor.',
  /** The language to switch to, in that language. */
  switchLanguage: 'English',
  ...plErrors,
};

const en: typeof pl = {
  title: 'Locked in the Workshop',
  connecting: 'Connecting…',
  connected: 'Connected',
  disconnected: 'No connection – retrying…',
  nameLabel: 'Your name',
  codeLabel: 'Code from the TV',
  join: 'Join',
  greeting: (name: string) => `Hi, ${name}!`,
  waiting: 'You are in the workshop. Look at the TV.',
  switchLanguage: 'Polski',
  ...enErrors,
};

export const strings = { pl, en };
