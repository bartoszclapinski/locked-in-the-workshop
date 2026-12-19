import type { TvPlateGroup } from '../../shared/game/plates';
import type { Language } from '../../shared/i18n/language';
import { strings } from './strings';

/** A line above the strip that says how the holding of a group of plates goes. */
export interface PlateLine {
  readonly label: string;
  /** Empty = only the label. */
  readonly value: string;
  /** Says how many plates are occupied; it is the first line of its group. */
  readonly isNumber: boolean;
}

/** Of the groups with an elf on a shining plate, in the order of the room file. */
export function plateLines(groups: readonly TvPlateGroup[], language: Language): PlateLine[] {
  const t = strings[language];
  return groups.flatMap(({ progress }) => {
    if (progress === null) return [];
    const { occupied, needed, sameTime, secondsLeft } = progress;
    const lines = [{ label: t.plates, value: `${occupied} / ${needed}`, isNumber: true }];
    if (sameTime) lines.push({ label: t.stepOnTogether, value: '', isNumber: false });
    if (secondsLeft !== null) lines.push({ label: t.holdOn, value: `${secondsLeft} s`, isNumber: false });
    return lines;
  });
}
