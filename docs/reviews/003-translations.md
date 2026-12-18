# Review 003: Translations – Polish and English (S-29)

- Spec: `docs/specs/003-translations.md`
- Plan: `docs/plans/003-translations.md`
- Branch: `night/2026-12-18` (diff `f12a727..a297d83`)
- Reviewer: agent `reviewer` (read-only); the main session ran the checks and looked at the rendered pages
- Date: 2026-12-19

## Verdict: ✅ done, ready for the playtest

No blocking issues. Real phones, the real TV and the wording of the texts are left to the playtest.

## Results

- `npm run check`: ✅ green – lint and typecheck clean, Vitest 34 files / 364 tests passed.
- `npm run test:e2e`: ✅ green – 11 tests passed (Chromium, `npm run start` on port 3100).
- Rendered pages (main session, Chromium, production build), each in both languages: the TV at 1280×720 with 0 players,
  6 players and no connection; the phone at 360×640 with the join form and an error, the waiting screen with a
  12-character name, and no connection. Nothing overlaps or leaves the screen, and the TV layout does not move.

## Acceptance criteria

| #   | Criterion                            | Test(s)                                                               | Met?                                                                          |
| --- | ------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | Polish at the start                  | `languageSetting.test.ts`, E2E with an `en-US` browser (TV and phone) | Yes                                                                           |
| 2   | One tap switches the whole join form | E2E "the join form switches its language…"                            | Yes – also the page title and `lang`                                          |
| 3   | Typed name and code stay             | E2E "the join form switches its language…"                            | Yes                                                                           |
| 4   | Error shown in the new language      | E2E "the join form switches its language…"                            | Yes – tested with the wrong code; the other errors use the same path          |
| 5   | A joined player stays in the lobby   | E2E "a joined player switches only their own phone…"                  | Yes – one connection, only `join` was sent                                    |
| 6   | Other screens stay in Polish         | E2E "a joined player switches only their own phone…"                  | Yes                                                                           |
| 7   | TV: `L` key or a click               | E2E "the tv switches its language…", `languageKey.test.ts`            | Yes – the click is tested from Polish to English, the key both ways           |
| 8   | TV status and request                | `lobbyView.test.ts`                                                   | Yes – no connection also seen on the screen, no network only in the unit test |
| 9   | Remembered after a reload            | `languageSetting.test.ts`, E2E (phone and TV)                         | Yes                                                                           |
| 10  | Blocked storage, unknown value       | `languageSetting.test.ts`, `language.test.ts`                         | Yes – not tried in a real browser with blocked storage                        |
| 11  | Broken `strings.ts`                  | `translationCheck.test.ts`, `translations.test.ts`                    | Yes                                                                           |
| 12  | Identical texts                      | `translationCheck.test.ts`, `translations.test.ts`                    | Yes – the list of exceptions is empty                                         |
| 13  | Broken content text                  | `translationCheck.test.ts`, `localizedText.test.ts`                   | Yes                                                                           |
| 14  | New files are checked by themselves  | `translationCheck.test.ts` (temporary folder), `translations.test.ts` | Yes                                                                           |
| 15  | Nothing overlaps or is cut           | screenshots, see Results                                              | Yes on this laptop; real TV and phones: playtest                              |

Very long player names on the TV are still shortened ("Maksymili… 2"). That is the S-02 behavior, the same in both languages.

## Blocking issues

None.

## Suggestions (non-blocking)

- **N1. The language button is lower than the checklist asks** – `src/client/phone/styles.css:61`. It is 48 px high.
  The spec allows 44 px, `REVIEW_CHECKLIST.md` says at least 56 px for phone buttons. The cost of a missed tap is low,
  because this is a secondary button. Fix: `min-height: 56px` for the button and the header, or accept the exception.
- **N2. No automated test covers the shrinking TV title** – `src/client/tv/LobbyScene.ts:102`. On this laptop the title
  fits, so the loop never runs in the tests; it was only checked once by hand with Verdana. If it broke, for example
  with the new font in S-11, the title could run into the description while the tests stay green. Fix: move the choice
  of the size to a pure function with an injected measure, like `fitName.ts`, and test it.

## Checklist

- Passed: scope, plan ticked off with deviations described, purity of `src/shared/`, no change to the server or the
  protocol, only `pl` or `en` in browser storage, no skipped tests, texts only in `strings.ts`, TV text of 24 px.
- Failed: phone buttons of at least 56 px (N1); the spec allows it.
- Not verified: iOS and Android phones, readability from the sofa, a wider system font, the no-network screen by eye.
- Already documented: a room text written as a plain string passes the check, so the room schema of S-07 must require
  `{ "pl", "en" }`; `localize` has no user outside its tests until then.

## To check in the playtest

1. The language button on a real phone: easy to hit, not tapped by accident (N1).
2. The gray „English · L” label on the TV: the host can find it, and it does not distract the others.
3. The wording of the English texts.
