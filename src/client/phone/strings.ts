import type { ElfId } from '../../shared/lobby/elves';
import type { ErrorCode } from '../../shared/protocol';

/** The elf names are in `common/strings.ts`, because the TV shows them too. */
type ElfTexts = Record<`${ElfId}${'Color' | 'Skill'}`, string>;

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
  replaced: 'Grasz już w innej karcie.',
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
  replaced: 'You are already playing in another tab.',
};

const plElves = {
  strongmanColor: 'Czerwony',
  handymanColor: 'Pomarańczowy',
  tinyColor: 'Żółty',
  uvTorchColor: 'Zielony',
  runeReaderColor: 'Niebieski',
  keenEarColor: 'Fioletowy',
  strongmanSkill: 'Przesuwa ciężkie skrzynie',
  handymanSkill: 'Naprawia zepsute mechanizmy',
  tinySkill: 'Wchodzi do szybów',
  uvTorchSkill: 'Widzi ukryte znaki',
  runeReaderSkill: 'Czyta stare runy elfów',
  keenEarSkill: 'Słyszy, co tyka w środku',
} satisfies ElfTexts;

const enElves: typeof plElves = {
  strongmanColor: 'Red',
  handymanColor: 'Orange',
  tinyColor: 'Yellow',
  uvTorchColor: 'Green',
  runeReaderColor: 'Blue',
  keenEarColor: 'Purple',
  strongmanSkill: 'Moves heavy crates',
  handymanSkill: 'Repairs broken mechanisms',
  tinySkill: 'Crawls into ventilation shafts',
  uvTorchSkill: 'Sees hidden marks',
  runeReaderSkill: 'Reads old elf runes',
  keenEarSkill: 'Hears what ticks inside',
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
  /** The language to switch to, in that language. */
  switchLanguage: 'English',
  chooseTitle: 'Wybierz elfa',
  chooseText: 'Każdy elf umie coś, czego nie umieją inni.',
  free: 'wolny',
  you: 'ty',
  ready: 'Gotowe',
  changeElf: 'Zmień elfa',
  start: 'Start',
  waitingFor: (names: string) => `Czekamy na: ${names}`,
  tooFewElves: 'Potrzebne są co najmniej 2 elfy',
  hostWillStart: (host: string) => `Gdy wszyscy będą gotowi, ${host} naciśnie Start.`,
  returning: 'Wracamy do gry…',
  playHere: 'Graj tutaj',
  walk: 'Chodź strzałkami i patrz na telewizor.',
  neArrow: 'w prawo w górę',
  seArrow: 'w prawo w dół',
  swArrow: 'w lewo w dół',
  nwArrow: 'w lewo w górę',
  action: 'Akcja',
  nothingHere: 'Tu nic nie da się zrobić.',
  tryMagnifier: 'Tu nic nie da się zrobić. Spróbuj Lupy.',
  moveCloser: 'Podejdź bliżej czegoś.',
  ...plElves,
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
  switchLanguage: 'Polski',
  chooseTitle: 'Choose your elf',
  chooseText: 'Every elf can do something the others cannot.',
  free: 'free',
  you: 'you',
  ready: 'Ready',
  changeElf: 'Change elf',
  start: 'Start',
  waitingFor: (names: string) => `Waiting for: ${names}`,
  tooFewElves: 'At least 2 elves are needed',
  hostWillStart: (host: string) => `When everyone is ready, ${host} will press Start.`,
  returning: 'Coming back to the game…',
  playHere: 'Play here',
  walk: 'Walk with the arrows and look at the TV.',
  neArrow: 'up right',
  seArrow: 'down right',
  swArrow: 'down left',
  nwArrow: 'up left',
  action: 'Action',
  nothingHere: 'There is nothing to do here.',
  tryMagnifier: 'There is nothing to do here. Try the Magnifier.',
  moveCloser: 'Move closer to something.',
  ...enElves,
  ...enErrors,
};

export const strings = { pl, en };
