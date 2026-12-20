import type { ElfId } from '../../shared/lobby/elves';
import type { Level } from '../../shared/lobby/level';

interface CommonTexts extends Record<ElfId | Level, string> {
  /** With the name of the level. */
  levelIs: (level: string) => string;
  /** With the names of the room in which a saved game goes on and of its level. */
  nextIs: (room: string, level: string) => string;
}

// Player-facing texts used by both the TV and the phones; `strings[language]` is the table of one language.
const pl: CommonTexts = {
  strongman: 'Siłacz',
  handyman: 'Złota rączka',
  tiny: 'Mały',
  uvTorch: 'Latarka UV',
  runeReader: 'Tłumacz run',
  keenEar: 'Słuch',
  easy: 'Łatwy',
  normal: 'Normalny',
  hard: 'Trudny',
  levelIs: (level) => `Poziom: ${level}`,
  nextIs: (room, level) => `Dalej: ${room} · ${level}`,
};

const en: CommonTexts = {
  strongman: 'Strongman',
  handyman: 'Handyman',
  tiny: 'Tiny',
  uvTorch: 'UV Torch',
  runeReader: 'Rune Reader',
  keenEar: 'Keen Ear',
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  levelIs: (level) => `Difficulty: ${level}`,
  nextIs: (room, level) => `Next: ${room} · ${level}`,
};

export const strings = { pl, en };
