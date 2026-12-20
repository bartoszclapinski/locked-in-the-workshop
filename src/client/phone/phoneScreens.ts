import type { PhoneView } from '../../shared/game/phoneView';
import type { Language } from '../../shared/i18n/language';
import { ELF_IDS, type ElfId } from '../../shared/lobby/elves';
import type { LobbyPhoneView } from '../../shared/lobby/views';
import { strings } from './strings';

export interface ElfRow {
  readonly elf: ElfId;
  readonly state: 'free' | 'taken' | 'mine';
  /** Shown on the right of the row: "free", the player's name, or "you". */
  readonly owner: string;
}

/** Always all six, in the order of the GDD. */
export function elfRows(view: Pick<LobbyPhoneView, 'elf' | 'takenElves'>, language: Language): ElfRow[] {
  const t = strings[language];
  return ELF_IDS.map((elf) => {
    if (elf === view.elf) return { elf, state: 'mine', owner: t.you };
    const taken = view.takenElves.find((other) => other.elf === elf);
    return taken ? { elf, state: 'taken', owner: taken.name } : { elf, state: 'free', owner: t.free };
  });
}

/** Why the host cannot press Start; empty when they can. */
export function startBlocker(
  view: Pick<LobbyPhoneView, 'canStart' | 'waitingFor'>,
  language: Language,
): string {
  if (view.canStart) return '';
  const t = strings[language];
  return view.waitingFor.length > 0 ? t.waitingFor(view.waitingFor.join(', ')) : t.tooFewElves;
}

/** What the card above the buttons shows. */
export type CardKind = 'closeUp' | 'carrying' | 'dark' | 'itemHere' | 'nearby' | 'plate' | 'empty';

/**
 * The first that applies. The cards of items have a line about what is nearby, so they come before it; an elf on
 * a plate can look at what is next to it, so the plate gives way to that. What is open or in the hands is known also in
 * the dark.
 */
export function cardKind({
  nearby,
  closeUp,
  plate,
  carrying,
  itemHere,
  inDark,
}: Pick<PhoneView, 'nearby' | 'closeUp' | 'plate' | 'carrying' | 'itemHere' | 'inDark'>): CardKind {
  if (closeUp !== null) return 'closeUp';
  if (carrying !== null) return 'carrying';
  if (inDark) return 'dark';
  if (itemHere !== null) return 'itemHere';
  if (nearby !== null) return 'nearby';
  return plate === null ? 'empty' : 'plate';
}
