import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import type { TvLobby } from '../../shared/lobby/views';
import { strings } from './strings';

/** The room and the level of the saved game while it is played on, otherwise only the level. */
export function levelLine(
  { level, savedGame }: Pick<TvLobby, 'level' | 'savedGame'>,
  language: Language,
): string {
  const { levelIs, nextIs, [level]: name } = strings[language];
  return savedGame?.playOn ? nextIs(localize(savedGame.nextRoom, language), name) : levelIs(name);
}
