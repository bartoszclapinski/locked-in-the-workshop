# 0004. Rooms described in JSON

- Status: Accepted
- Date: 2026-12-18

## Context

Designing puzzles will take the most time, not the code. The rooms (Packing Room, Stable, Boiler Room, Sorting Room, Hall)
are made of the same building blocks.

## Decision

A room is a file `content/rooms/<id>.json`: tiles, objects, conditions and effects. The engine knows the condition and effect types
but not specific rooms. The schema is validated at server start and in tests.

## Consequences

A new room requires no code changes unless a new block type is needed (then a spec + a test).
Difficulty level and player count are room parameters, not separate files.
