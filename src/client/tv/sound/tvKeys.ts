import { isLanguageKey } from '../languageKey';
import type { SoundStatus } from '../tvModel';
import { isMusicKey } from './musicKey';

type KeyPress = Parameters<typeof isLanguageKey>[0];

/** What a key on the TV page does. The key that turns the sound on never mutes, and without Web Audio M does nothing. */
export function keyMeaning(event: KeyPress, sound: SoundStatus): { language: boolean; music: boolean } {
  return { language: isLanguageKey(event), music: isMusicKey(event) && sound === 'on' };
}
