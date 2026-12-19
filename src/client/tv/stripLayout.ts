import { fitName } from './fitName';
import { WIDTH } from './screen';

/** One player in the strip under the room. */
export interface Pill {
  readonly x: number;
  readonly width: number;
  readonly name: { text: string; size: number };
  readonly skill: { text: string; size: number };
}

/** Inside, from left to right: `padding`, the circle, `gap`, the texts, `end`. */
export const PILL = { top: 632, height: 64, padding: 6, circle: 30, gap: 8, end: 14 };
/** Where the texts begin, from the left edge of the pill. */
export const PILL_TEXT_X = PILL.padding + PILL.circle + PILL.gap;

const SPACE = 8;
/** Six pills with it take 1198 px, which leaves 40 px on both sides. */
const TEXT_WIDTH = 135;
const NAME_SIZES = [24, 22, 20];
const SKILL_SIZES = [20];

/** One row in the middle of the screen; every pill is as wide as its text needs. */
export function stripPills(
  players: readonly { name: string; skill: string }[],
  measure: (text: string, size: number, bold: boolean) => number,
): Pill[] {
  const pills = players.map((player) => {
    const name = fitName(player.name, TEXT_WIDTH, NAME_SIZES, (text, size) => measure(text, size, true));
    const skill = fitName(player.skill, TEXT_WIDTH, SKILL_SIZES, (text, size) => measure(text, size, false));
    const textWidth = Math.max(measure(name.text, name.size, true), measure(skill.text, skill.size, false));
    return { name, skill, width: PILL_TEXT_X + Math.ceil(textWidth) + PILL.end };
  });
  const total = pills.reduce((sum, { width }) => sum + width + SPACE, -SPACE);
  let x = Math.floor((WIDTH - total) / 2);
  return pills.map((pill) => {
    const placed = { ...pill, x };
    x += pill.width + SPACE;
    return placed;
  });
}
