/** What the browser remembers about its place in the game. The name of the player is not here on purpose. */
export interface Seat {
  readonly token: string;
  /** The room code, as used to join. */
  readonly room: string;
}

export interface SeatStorage {
  /** `null` when nothing (or nothing readable) is remembered. */
  read(): Seat | null;
  save(seat: Seat): void;
  /** Does nothing when another token is remembered: it belongs to a newer page. */
  forget(token: string): void;
}

const KEY = 'seat';

/**
 * `storage` is a function, because merely reading `window.localStorage` may throw. With a blocked storage the seat
 * lasts until the page is closed.
 */
export function createSeatStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
): SeatStorage {
  const read = (): Seat | null => {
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
    read,
    save: ({ token, room }) => tryTo(() => storage().setItem(KEY, JSON.stringify({ token, room }))),
    forget: (token) => {
      if (read()?.token === token) tryTo(() => storage().removeItem(KEY));
    },
  };
}

/** Throws when the text is not JSON. */
function parseSeat(text: string | null): Seat | null {
  const value: unknown = JSON.parse(text ?? 'null');
  if (typeof value !== 'object' || value === null) return null;
  const { token, room } = value as Record<string, unknown>;
  if (typeof token !== 'string' || typeof room !== 'string') return null;
  return token === '' || room === '' ? null : { token, room };
}
