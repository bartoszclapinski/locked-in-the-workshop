import { randomInt } from 'node:crypto';
import { MAX_SEED } from '../shared/rooms/drawnCodes';

/** A seed that nobody can foresee. */
export function randomSeed(): number {
  return randomInt(MAX_SEED + 1);
}
