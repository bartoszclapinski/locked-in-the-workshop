import type { Language } from '../../shared/i18n/language';
import type { Feeding } from './feedings';
import type { PlateLine } from './plateLines';
import { strings } from './strings';

/** One sentence for every feeding, e.g. „Dzwonek zjadł siano”. */
export function feedLines(feedings: readonly Feeding[], language: Language): PlateLine[] {
  const t = strings[language];
  return feedings.map(({ sign, look }) => ({
    label: `${t[`${sign}Ate`]} ${t[look]}`,
    value: '',
    isNumber: false,
  }));
}
