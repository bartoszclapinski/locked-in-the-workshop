import type { Direction } from '../../shared/grid/direction';

/** A slow press of a child must stay one step. */
export const WALK_DELAY_MS = 400;
/** About four tiles a second: one can still let go on the right tile. */
export const WALK_STEP_MS = 250;

export interface ArrowWalk {
  /** One step at once, again after 400 ms and then every 250 ms. Ends the walk of any other holder first. */
  press(dir: Direction, holder: string): void;
  /** Ends the walk only when `holder` started it; any other release does nothing. */
  release(holder: string): void;
  /** Ends whatever walks; does nothing when nothing walks. */
  end(): void;
}

/**
 * The timing of a held arrow; knows nothing about the DOM or the network. A holder is e.g. `pointer 3` or
 * `key ArrowLeft`. `step` may end the walk itself, so the next timer is armed before every step.
 */
export function createArrowWalk(step: (dir: Direction) => void): ArrowWalk {
  let walking: { holder: string; timer: ReturnType<typeof setTimeout> } | null = null;

  const end = (): void => {
    if (walking === null) return;
    clearTimeout(walking.timer);
    walking = null;
  };
  const stepAfter = (dir: Direction, holder: string, delay: number): void => {
    walking = { holder, timer: setTimeout(() => stepAfter(dir, holder, WALK_STEP_MS), delay) };
    step(dir);
  };

  return {
    press: (dir, holder) => {
      end();
      stepAfter(dir, holder, WALK_DELAY_MS);
    },
    release: (holder) => {
      if (walking?.holder === holder) end();
    },
    end,
  };
}
