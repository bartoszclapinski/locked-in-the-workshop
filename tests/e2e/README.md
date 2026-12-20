# tests/e2e

Playwright scenarios: one context as the TV (1280×720), at least two as phones. Selectors via `data-testid`.
Helpers are in `pages.ts`. All tests but those of `adventure.spec.ts`, `plates.spec.ts` and `items.spec.ts` share one server, so each test closes its phones and `openTv` waits for an empty lobby.
Seats outlive their phones, so `playwright.config.ts` shortens the waiting times from 60 s and 10 min to 4 s. A test that reloads a phone in the lobby must be quicker than that.
`card-layout.spec.ts` puts a fake server behind the real phone page (`routeWebSocket`), so it can measure every close-up and every keypad of every room file, the cards about a plate and about items, the three names of Action, the end screen and the screen of the walk, without walking to them.
`startedPlayers` starts a game with any elves, `startedPair` with Ola (Strongman) and Kuba (Tiny). `skills.spec.ts` pushes the crate, checks it by pixels, and finds the digits with four phones.
`safe.spec.ts` types on the keypad, checks the open safe, the open door and the end by pixels, and plays a whole evening: two players complete the room and start again. Use `countAllPixels` for many colors of one picture, because every screenshot is slow.
`adventure.spec.ts` goes from room to room. It starts its own server with the test adventure (`tests/adventures/three-rooms`) on port 3101 in the test process; a second `npm run start` would empty `dist/` under the first one. Every walk between rooms takes the real 6 seconds; `goOn` waits for its end.
`plates.spec.ts` does the same on port 3102 with `tests/adventures/pressure-plates`: two players hold the plates in the first room and step on them together in the second. Its other tests put a fake server behind the real TV page, to measure the lines about the plates in a 16×12 room in both languages.
`items.spec.ts` uses port 3103 and `tests/adventures/carried-items` on Easy: two players carry four items to their places, with one mistake, and leave. Its `press` waits half a second first, because the server ignores a quicker second tap.
`difficulty.spec.ts` chooses the level and plays the Packing Room on Easy and on Hard. `chooseLevel` taps a level on the phone of the host; `startedPlayers` gives the phones to its last argument, so a test chooses the level there.
The server of the tests has a fixed seed (`GAME_SEED` in `playwright.config.ts`), so the drawn codes are known: `codeOn(level)` and `CODE` (Normal) open the safe of the Packing Room, and `finish` takes such a code. The whole evening in `safe.spec.ts` does not use them: it reads the digits from the phones, like the players.
A server that already runs on port 3100 without this seed makes these tests fail.
`openTv` takes another window, pixel ratio or address (`?picture=720`). `picture`, `countPixels` and `changedPixels` work only at 1280×720. In bigger windows use `edgesOf` (where something is), `blurredPixels` (how sharp it is) and `colorsAt`:
they take and return pixels of the 1280×720 layout, and the window must be 16:9. Call `drawn` first, because the hidden texts change a few frames before the canvas. `tv-scale.spec.ts` checks the sizes, `sharp-picture.spec.ts` the rest.
A 4K window draws Full HD, as on Christmas Eve, unless the address has `?picture=2160`; check `drawingSize`, so that a test does not quietly look at the wrong drawing. The helpers count from the window, not from the drawing.
The room code is random, so at Full HD in a 4K window compare the blur of all four letters together: the results of one letter overlap.
`openTab` opens another page in the browser of a phone: it has the same storage, so it takes over the seat.
The TV is drawn by the graphics card (`--enable-gpu` in `playwright.config.ts`); with the processor alone the server of the game gets too little time and the limits of 1 second fail. Two pictures of the same screen are never exactly equal then, so compare them with `changedPixels`.
