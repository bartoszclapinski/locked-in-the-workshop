const FIRST_DELAY_MS = 500;
const MAX_DELAY_MS = 3000;

/** Delay before reconnect attempt number `attempt` (0-based): 0.5 s, 1 s, 2 s, then 3 s forever. */
export function backoffDelay(attempt: number): number {
  return Math.min(FIRST_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
}
