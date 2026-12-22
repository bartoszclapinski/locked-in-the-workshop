import type { TvRoomView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import type { ElfId } from '../../shared/lobby/elves';
import { strings } from './strings';

/** The film before the results; drawn by Phaser and mirrored into the DOM. */
export interface FilmView {
  readonly scene: 'film';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  /** The request to turn on the sound, or the note after M; usually empty. */
  readonly soundLine: string;
  /** On the clock of `performance.now()`; it alone decides which moment of the film is shown. */
  readonly startedAt: number;
  /** Of all players in joining order, also of the napping ones: they have played, too. */
  readonly elves: readonly ElfId[];
  /** The only text of the film, at its end. */
  readonly wishes: string;
}

/** The size of the letters of the wishes. */
export const WISHES_SIZE = 110;

export function filmView(
  { players }: TvRoomView,
  language: Language,
  status: string,
  soundLine: string,
  startedAt: number,
): FilmView {
  return {
    ...{ scene: 'film', language, status, soundLine, startedAt },
    elves: players.map(({ elf }) => elf),
    wishes: strings[language].merryChristmas,
  };
}
