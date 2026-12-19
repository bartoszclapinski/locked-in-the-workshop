import type { ElfId } from '../../shared/lobby/elves';

// Player-facing texts used by both the TV and the phones; `strings[language]` is the table of one language.
const pl: Record<ElfId, string> = {
  strongman: 'Siłacz',
  handyman: 'Złota rączka',
  tiny: 'Mały',
  uvTorch: 'Latarka UV',
  runeReader: 'Tłumacz run',
  keenEar: 'Słuch',
};

const en: typeof pl = {
  strongman: 'Strongman',
  handyman: 'Handyman',
  tiny: 'Tiny',
  uvTorch: 'UV Torch',
  runeReader: 'Rune Reader',
  keenEar: 'Keen Ear',
};

export const strings = { pl, en };
