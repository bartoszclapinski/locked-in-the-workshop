# 0003. Authoritative server, logic as pure functions

- Status: Accepted
- Date: 2026-12-18

## Context

Every phone sees different information. If the logic ran on the TV or the phones, private data would reach everyone.
We also need state saving and easy testing (the AI does a lot of the work, so tests are the safety net).

## Decision

The server holds the game state. Rules are pure functions in `src/shared/`: `reduce(state, action, ctx)`,
`viewForTv(state)`, `viewForPlayer(state, id)`. Randomness through a seed, time through `tick` actions.

## Consequences

Logic is tested without the network and without Phaser, including a full room playthrough. Clients are "dumb".
Saving state means serializing `GameState` to JSON.
