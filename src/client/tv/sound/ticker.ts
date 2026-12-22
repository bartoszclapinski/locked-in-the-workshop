const TICK_MS = 1000;

/** The quiet clock of the tower: one tick a second, tick and tock by turns. No work on any frame of the picture. */
export function createTicker(tick: (isTock: boolean) => void): { update(isTicking: boolean): void } {
  let timer: ReturnType<typeof setInterval> | null = null;
  let isTock = false;
  const next = (): void => {
    tick(isTock);
    isTock = !isTock;
  };
  return {
    update(isTicking) {
      if (isTicking && timer === null) {
        isTock = false;
        next();
        timer = setInterval(next, TICK_MS);
      } else if (!isTicking && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
