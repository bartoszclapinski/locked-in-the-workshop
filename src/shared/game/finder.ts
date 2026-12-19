import { ELF_IDS, type ElfId } from '../lobby/elves';
import type { Finder } from '../rooms/conditions';
import type { GameState } from './gameState';

/**
 * The player of this elf as the one who uses an object: with the own skill, and with the skill of every elf that is not
 * on the floor, because nobody has chosen it or its player is absent.
 */
export function finderOf({ tiles, flags }: Pick<GameState, 'tiles' | 'flags'>, elf: ElfId): Finder {
  return { skills: ELF_IDS.filter((other) => other === elf || tiles[other] === undefined), flags };
}
