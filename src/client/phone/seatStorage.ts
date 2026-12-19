import { normalizeRoomCode } from '../../shared/lobby/roomCode';

/** What the browser remembers about its place in the game. The name of the player is not here on purpose. */
export interface Seat {
  readonly token: string;
  /** The room code, as used to join. */
  readonly room: string;
}

export interface SeatStorage {
  /** `null` when nothing (or nothing readable) is remembered. */
  read(): Seat | null;
  /** Also marks the seat as taken by this page. */
  save(seat: Seat): void;
  /** Whether another page was the last one to save a seat in this room. */
  isWithAnotherPage(room: string): boolean;
  /** Does nothing when another token is remembered: it belongs to a newer page. */
  forget(token: string): void;
}

/** The seat and the id of the page that was the last to take it. */
interface SavedSeat extends Seat {
  readonly page: string;
}

const KEY = 'seat';

/** Random; `crypto.randomUUID` is missing on a page served over plain http on the home network. */
export function newPageId(): string {
  const bytes = [...crypto.getRandomValues(new Uint8Array(8))];
  return bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * `storage` is a function, because merely reading `window.localStorage` may throw. With a blocked storage the seat
 * lasts until the page is closed. `page` is the id of this page, new after every page load.
 */
export function createSeatStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  page: string,
): SeatStorage {
  const readSaved = (): SavedSeat | null => {
    try {
      return parseSeat(storage().getItem(KEY));
    } catch {
      return null;
    }
  };
  const tryTo = (change: () => void): void => {
    try {
      change();
    } catch {
      // Blocked storage.
    }
  };

  return {
    read: () => {
      const saved = readSaved();
      return saved && { token: saved.token, room: saved.room };
    },
    save: ({ token, room }) => tryTo(() => storage().setItem(KEY, JSON.stringify({ token, room, page }))),
    isWithAnotherPage: (room) => {
      const saved = readSaved();
      return (
        saved !== null && saved.page !== page && normalizeRoomCode(saved.room) === normalizeRoomCode(room)
      );
    },
    forget: (token) => {
      if (readSaved()?.token === token) tryTo(() => storage().removeItem(KEY));
    },
  };
}

/** Throws when the text is not JSON. */
function parseSeat(text: string | null): SavedSeat | null {
  const value: unknown = JSON.parse(text ?? 'null');
  if (typeof value !== 'object' || value === null) return null;
  const { token, room, page } = value as Record<string, unknown>;
  if (typeof token !== 'string' || typeof room !== 'string' || typeof page !== 'string') return null;
  return token === '' || room === '' ? null : { token, room, page };
}
