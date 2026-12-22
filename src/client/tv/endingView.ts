import type { TvRoomView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { doneView, type DoneView } from './doneView';
import { strings } from './strings';

/** The end of the story; drawn by Phaser and mirrored into the DOM. */
export interface EndingView extends DoneView {
  readonly scene: 'ending';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  /** The request to turn on the sound, or the note after M; usually empty. */
  readonly soundLine: string;
  /** At least one. */
  readonly sentences: readonly string[];
}

/** `null` = this room has no ending, or it is not the last one. */
export function endingView(
  game: TvRoomView,
  language: Language,
  status: string,
  soundLine: string,
): EndingView | null {
  const done = doneView(game, language);
  if (done === null || game.scene !== 'roomDone' || game.ending === null) return null;
  return {
    ...done,
    ...{ scene: 'ending', language, status, soundLine },
    // Also when it was the only room, for which the card would say that the room is complete.
    heading: strings[language].adventureComplete,
    sentences: game.ending.map((sentence) => localize(sentence, language)),
  };
}

/** The views are built in a fixed order, so equal texts are equal views. */
export function sameEnding(a: EndingView, b: EndingView): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
