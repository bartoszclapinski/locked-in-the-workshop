import type { Language } from '../../shared/i18n/language';
import type { ElfId } from '../../shared/lobby/elves';
import { strings as elfNames } from '../common/strings';
import { strings } from './strings';

/** The text under the name of a player: the skill, or that the player is absent. Empty before the choice of an elf. */
export function secondLine(
  language: Language,
  { elf, connected }: { elf: ElfId | null; connected: boolean },
): string {
  if (!connected) return strings[language].napping;
  return elf === null ? '' : elfNames[language][elf];
}
