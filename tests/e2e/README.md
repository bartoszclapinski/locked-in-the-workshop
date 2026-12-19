# tests/e2e

Playwright scenarios: one context as the TV (1280×720), at least two as phones. Selectors via `data-testid`.
Helpers are in `pages.ts`. All tests share one server, so each test closes its phones and `openTv` waits for an empty lobby
(a started game also ends only when all its phones are closed).
