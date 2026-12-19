import type { TvView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import type { ElfId } from '../../shared/lobby/elves';
import { strings } from './strings';

/** The texts of the card "Room complete". */
export interface DoneView {
  readonly heading: string;
  readonly title: string;
  readonly result: string;
  /** Who can play again; empty when nobody is connected. */
  readonly again: string;
  /** One dot for each, in joining order, also for those who are napping. */
  readonly elves: readonly ElfId[];
}

/** `null` before the end. */
export function doneView(game: TvView, language: Language): DoneView | null {
  if (game.scene !== 'roomDone') return null;
  const { title, seconds, hostId, players } = game;
  const t = strings[language];
  const count = String(players.length);
  const elves = players.length < 5 ? t.upTo4Elves(count) : t.from5Elves(count);
  const host = players.find(({ id }) => id === hostId);
  return {
    heading: t.roomComplete,
    title: localize(title, language),
    result: t.result(timeText(seconds), elves),
    again: host === undefined ? '' : t.playAgain(host.name),
    elves: players.map(({ elf }) => elf),
  };
}

/** `mm:ss`, also for more than an hour. */
export function timeText(seconds: number): string {
  const parts = [Math.floor(seconds / 60), seconds % 60];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

/** Whether both look the same; the elves follow from the players. */
export function sameDone(a: DoneView | null, b: DoneView | null): boolean {
  if (a === null || b === null) return a === b;
  return a.heading === b.heading && a.title === b.title && a.result === b.result && a.again === b.again;
}
