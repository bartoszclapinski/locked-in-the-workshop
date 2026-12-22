/** Whether the music plays; the server does not know it. */
export interface MusicSetting {
  readonly isOn: boolean;
  /** Changes `isOn` and remembers it in this browser, if the browser allows that. */
  toggle(): void;
}

const KEY = 'music-tv';

/** `storage` is a function, because merely reading `window.localStorage` may throw. */
export function createMusicSetting(storage: () => Pick<Storage, 'getItem' | 'setItem'>): MusicSetting {
  let isOn = true;
  try {
    isOn = storage().getItem(KEY) !== 'off';
  } catch {
    // Blocked storage: the music is on.
  }
  return {
    get isOn() {
      return isOn;
    },
    toggle() {
      isOn = !isOn;
      try {
        storage().setItem(KEY, isOn ? 'on' : 'off');
      } catch {
        // Blocked storage: the choice lasts until the page is closed.
      }
    },
  };
}
