import { FILM_MS } from '../../../shared/game/film';
import { WIDTH } from '../screen';
import { CHRISTMAS_MS, WISHES_MS } from './filmTimes';
import { between, progress, sprite, type Sprite } from './sprites';

// Shot 5, in the sky of the results: the sleigh gets small in the distance, and the wishes come.

const FROM = { x: 60, y: 170, scale: 0.7 };
/** Left of the moon; the results keep it here. */
const TO = { x: 560, y: 95, scale: 0.22 };
const WISHES = { x: WIDTH / 2, y: 450, comeMs: 300 };

export function farewellSprites(ms: number): Sprite[] {
  const alpha = progress(ms, WISHES_MS, WISHES_MS + WISHES.comeMs);
  return [distantSleigh(ms), sprite('wishes', WISHES, { alpha })];
}

/** From the end of the film on always in the same place. */
export function distantSleigh(ms: number): Sprite {
  // Slower and slower.
  const t = 1 - (1 - progress(ms, CHRISTMAS_MS, FILM_MS)) ** 2;
  const place = { x: between(FROM.x, TO.x, t), y: between(FROM.y, TO.y, t) };
  return sprite('sleigh', place, { scale: between(FROM.scale, TO.scale, t) });
}
