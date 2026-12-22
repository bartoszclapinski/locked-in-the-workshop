import { farewellSprites } from './farewell';
import { curtainAt, shotAt, type Shot } from './filmTimes';
import { roofsSprites } from './roofs';
import { sprite, type Sprite } from './sprites';
import { takeOffSprites } from './takeOff';
import { yardSprites } from './yard';

/** The still pictures of the film; the first two shots are in one. */
export type Place = 'yard' | 'moon' | 'roofs' | 'sky';

const PLACES: Record<Shot, Place> = {
  goodbye: 'yard',
  presents: 'yard',
  takeOff: 'moon',
  roofs: 'roofs',
  christmas: 'sky',
};

/** After the end it is still the last one, until the results come. */
export function placeAt(ms: number): Place {
  const shot = shotAt(ms);
  return PLACES[shot === 'results' ? 'christmas' : shot];
}

const SPRITES: Record<Place, (ms: number, elfCount: number) => Sprite[]> = {
  yard: yardSprites,
  moon: takeOffSprites,
  roofs: roofsSprites,
  sky: farewellSprites,
};

/**
 * Everything that may move in the place of this moment, back to front: the same ids in the same order as long as the
 * place is the same. Only the time decides, so late frames never slow the film down.
 */
export function filmFrame(ms: number, elfCount: number): readonly Sprite[] {
  return [...SPRITES[placeAt(ms)](ms, elfCount), sprite('curtain', { x: 0, y: 0 }, { alpha: curtainAt(ms) })];
}
