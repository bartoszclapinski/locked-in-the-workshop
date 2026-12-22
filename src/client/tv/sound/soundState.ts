import type { Language } from '../../../shared/i18n/language';
import { strings } from '../strings';
import type { TvModel } from '../tvModel';

/** Connected, an open room, and a big clock that shows a time. */
export function isTicking({ status, game }: TvModel): boolean {
  if (status !== 'connected' || game?.scene !== 'room') return false;
  return game.objects.some(({ look, sign }) => look === 'bigClock' && sign !== undefined);
}

/** Sound is on, the music is not muted, and the ending is not on the screen. */
export function musicShouldPlay({ sound, musicOn, game }: TvModel): boolean {
  const isEnding = game?.scene === 'roomDone' && game.ending !== null;
  return sound === 'on' && musicOn && !isEnding;
}

/** The note after M while it lasts, else the request to turn on the sound while it is needed, else ''. */
export function soundLine({ sound, musicNote }: TvModel, language: Language): string {
  const texts = strings[language];
  if (musicNote !== null) return musicNote.on ? texts.musicOn : texts.musicOff;
  return sound === 'locked' ? texts.soundLocked : '';
}
