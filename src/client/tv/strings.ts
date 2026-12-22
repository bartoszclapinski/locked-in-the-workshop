import type { BucketLook } from '../../shared/rooms/items';
import type { ReindeerSign } from '../../shared/rooms/objects';

/** The sentence about a feeding is made of the reindeer and the feed; the verb is with the reindeer, on which it depends. */
type FeedingTexts = Record<`${ReindeerSign}Ate` | BucketLook, string>;

const plFeedings: FeedingTexts = {
  starAte: 'Gwiazda zjadła',
  moonAte: 'Księżyc zjadł',
  bellAte: 'Dzwonek zjadł',
  noseAte: 'Rudolf zjadł',
  hayBucket: 'siano',
  appleBucket: 'jabłka',
  carrotBucket: 'marchewki',
  acornBucket: 'żołędzie',
  sugarBucket: 'cukier',
  mossBucket: 'mech',
  gingerbreadBucket: 'pierniki',
};

const enFeedings: FeedingTexts = {
  starAte: 'The Star ate',
  moonAte: 'The Moon ate',
  bellAte: 'The Bell ate',
  noseAte: 'Rudolph ate',
  hayBucket: 'hay',
  appleBucket: 'apples',
  carrotBucket: 'carrots',
  acornBucket: 'acorns',
  sugarBucket: 'sugar',
  mossBucket: 'moss',
  gingerbreadBucket: 'gingerbread',
};

// Player-facing TV texts; `strings[language]` is the table of one language.
const pl = {
  ...plFeedings,
  title: 'Zamknięci w Warsztacie',
  connecting: 'Łączenie z serwerem…',
  disconnected: 'Brak połączenia z serwerem – ponowne łączenie…',
  tagline: 'Gra na święta · 2–6 graczy',
  description: 'Telewizor pokazuje pokój, a telefon jest twoim padem. To, co na nim widzisz, wiesz tylko ty.',
  goTo: 'Wejdź na',
  typeCode: 'i wpisz kod',
  noNetwork: 'Podłącz laptopa do domowego Wi-Fi i uruchom grę jeszcze raz.',
  /** In the lobby, until the browser is in full screen. */
  fullScreen: 'Pełny ekran: klawisz F11',
  soundLocked: 'Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.',
  musicKey: 'M: muzyka',
  musicOff: 'Muzyka wyłączona',
  musicOn: 'Muzyka włączona',
  elves: 'Elfy w warsztacie',
  emptyPlace: 'Czekamy na elfa…',
  /** Instead of the skill of a player whose phone has lost the connection. */
  napping: 'Drzemie…',
  /** The word that is bold in the two hints below, as on the host's button. */
  start: 'Start',
  startHint: 'Gdy wszyscy będą gotowi, gospodarz naciska Start na telefonie',
  everyoneReady: (host: string) => `Wszyscy gotowi! ${host} naciska Start`,
  /** With the number of occupied and needed pressure plates after it, e.g. `2 / 3`. */
  plates: 'Płyty',
  /** With the seconds that are left, e.g. `3 s`. */
  holdOn: 'Trzymajcie',
  stepOnTogether: 'Wejdźcie razem',
  roomComplete: 'Pokój ukończony',
  upTo4Elves: (count: string) => `${count} elfy`,
  from5Elves: (count: string) => `${count} elfów`,
  result: (time: string, elves: string) => `Czas ${time} · ${elves}`,
  /** The time of all finished rooms together. */
  total: (time: string) => `Razem ${time}`,
  /** On the card between rooms, only when the game was really saved. */
  saved: 'Zapisano. To dobry moment na przerwę.',
  adventureComplete: 'Koniec przygody',
  /** Big, at the end of the ending film. */
  merryChristmas: 'Wesołych Świąt!',
  /** The last words of this and the next one are on the host's button. */
  nextRoom: (host: string) => `Idziemy dalej? ${host} naciska Następny pokój`,
  playAgain: (host: string) => `Jeszcze raz? ${host} naciska Zagraj jeszcze raz`,
  /** The title of the map between rooms. */
  factory: 'Fabryka Mikołaja',
  nextRoomIs: (name: string) => `Następny pokój: ${name}`,
  /** The language to switch to, in that language, and the key that does it. */
  switchLanguage: 'English · L',
  /** The place of the room on the list of the adventure, from 1, above its name. */
  roomNumber: (number: string) => `Pokój ${number}`,
  safeLocked: 'Sejf zamknięty',
  safeOpen: 'Sejf otwarty',
};

const en: typeof pl = {
  ...enFeedings,
  title: 'Locked in the Workshop',
  connecting: 'Connecting to the server…',
  disconnected: 'No connection to the server – reconnecting…',
  tagline: 'A Christmas game · 2–6 players',
  description: 'The TV shows the room and your phone is your gamepad. What you see on it, only you know.',
  goTo: 'Go to',
  typeCode: 'and type the code',
  noNetwork: 'Connect the laptop to the home Wi-Fi and start the game again.',
  fullScreen: 'Full screen: the F11 key',
  soundLocked: 'Click or press a key to turn on the sound.',
  musicKey: 'M: music',
  musicOff: 'Music off',
  musicOn: 'Music on',
  elves: 'Elves in the workshop',
  emptyPlace: 'Waiting for an elf…',
  napping: 'Napping…',
  start: 'Start',
  startHint: 'When everyone is ready, the host presses Start on their phone',
  everyoneReady: (host: string) => `Everyone is ready! ${host} presses Start`,
  plates: 'Plates',
  holdOn: 'Hold on',
  stepOnTogether: 'Step on together',
  roomComplete: 'Room complete',
  upTo4Elves: (count: string) => `${count} elves`,
  from5Elves: (count: string) => `${count} elves`,
  result: (time: string, elves: string) => `Time ${time} · ${elves}`,
  total: (time: string) => `In total ${time}`,
  saved: 'Saved. A good moment for a break.',
  adventureComplete: 'The end of the adventure',
  merryChristmas: 'Merry Christmas!',
  nextRoom: (host: string) => `Shall we go on? ${host} presses Next room`,
  playAgain: (host: string) => `Once more? ${host} presses Play again`,
  factory: "Santa's Factory",
  nextRoomIs: (name: string) => `Next room: ${name}`,
  switchLanguage: 'Polski · L',
  roomNumber: (number: string) => `Room ${number}`,
  safeLocked: 'Safe locked',
  safeOpen: 'Safe open',
};

export const strings = { pl, en };
