# tests/e2e

Playwright scenarios: one context as the TV (1280×720), at least two as phones. Selectors via `data-testid`.
Helpers are in `pages.ts`. All tests share one server, so each test closes its phones and `openTv` waits for an empty lobby.
Seats outlive their phones, so `playwright.config.ts` shortens the waiting times from 60 s and 10 min to 4 s. A test that reloads a phone in the lobby must be quicker than that.
`card-layout.spec.ts` puts a fake server behind the real phone page (`routeWebSocket`), so it can measure every close-up of every room file without walking to it.
`startedPlayers` starts a game with any elves, `startedPair` with Ola (Strongman) and Kuba (Tiny). `skills.spec.ts` pushes the crate, checks it by pixels, and finds the digits with four phones.
`openTab` opens another page in the browser of a phone: it has the same storage, so it takes over the seat.
