import type { TvRoomView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import type { ElfId } from '../../shared/lobby/elves';
import { strings } from './strings';

/** The texts of the card "Room complete", and of the one at the end of the adventure. */
export interface DoneView {
  readonly heading: string;
  readonly title: string;
  readonly result: string;
  /** The time of all rooms so far; empty in the first one, where it would be the same. */
  readonly total: string;
  /** That a break is safe now; empty when the game was not saved. */
  readonly saved: string;
  /** Who can go on or play again; empty when nobody is connected. */
  readonly again: string;
  /** One dot for each, in joining order, also for those who are napping. */
  readonly elves: readonly ElfId[];
}

/** `null` before the end of the room. */
export function doneView(game: TvRoomView, language: Language): DoneView | null {
  if (game.scene !== 'roomDone') return null;
  const { title, seconds, hostId, players, hasNextRoom, totalSeconds } = game;
  const t = strings[language];
  const count = String(players.length);
  const elves = players.length < 5 ? t.upTo4Elves(count) : t.from5Elves(count);
  const host = players.find(({ id }) => id === hostId);
  // A room that is the whole adventure only says that it is complete.
  const isEndOfMany = !hasNextRoom && totalSeconds !== null;
  const again = hasNextRoom ? t.nextRoom : t.playAgain;
  return {
    heading: isEndOfMany ? t.adventureComplete : t.roomComplete,
    title: localize(title, language),
    result: t.result(timeText(seconds), elves),
    total: totalSeconds === null ? '' : t.total(timeText(totalSeconds)),
    saved: game.saved ? t.saved : '',
    again: host === undefined ? '' : again(host.name),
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
  const parts = ['heading', 'title', 'result', 'total', 'saved', 'again'] as const;
  return parts.every((part) => a[part] === b[part]);
}
