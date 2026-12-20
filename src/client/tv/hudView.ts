import type { TvRoomView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { strings } from './strings';

/** Where the timer of a room counts from: an open room counts on, a finished one shows the time of its card. */
export type RoomClock = { readonly openedAt: number } | { readonly seconds: number };

/** The texts at the top of the screen in a room; the time is apart, because it changes every second. */
export interface HudView {
  /** „Pokój 2”. */
  readonly number: string;
  readonly name: string;
  /** `null` in a room without a safe. With two safes the first one. */
  readonly safe: { readonly text: string; readonly open: boolean } | null;
}

export function hudView({ room, objects }: TvRoomView, language: Language): HudView {
  const t = strings[language];
  const safe = objects.find(({ look }) => look === 'safe');
  return {
    number: t.roomNumber(String(room.number)),
    name: localize(room.name, language),
    safe: safe === undefined ? null : { text: safe.open ? t.safeOpen : t.safeLocked, open: safe.open },
  };
}

/** Whole seconds, counted from the clock of `openedAt`, never from frames: a tab in the background is right at once. */
export function clockSeconds(clock: RoomClock, now: number): number {
  if ('seconds' in clock) return clock.seconds;
  return Math.max(0, Math.floor((now - clock.openedAt) / 1000));
}
