# Plan 003. Translations: Polish and English

- Spec: `docs/specs/003-translations.md` (story S-29)
- Status: Done <!-- Draft → Approved → Done -->
- Approved by: Claude (night mode, 2026-12-19) – to be confirmed by Bartosz
- Branch: `night/2026-12-18` (night mode, rule 1; otherwise `feat/003-translations`)

## Approach

The language is a setting of one page: a small module in `src/client/common/` reads it once from the browser, keeps it
in memory and saves it on a switch. Rendering gets the language as an argument and takes its texts from
`strings[language]`; the server, the protocol and the network session never see it. The content text format is a few
pure functions in `src/shared/i18n/`. The completeness check lives in `tests/tooling/`, returns a list of problems
instead of asserting (so broken examples are testable) and finds its files by walking the folders. No new dependency.

### Key decisions inside the plan

- **One storage key per page:** `language-tv` and `language-phone`. With `npm run start` both pages have the same origin
  and so the same `localStorage`; a common key would let a phone tab on the laptop switch the TV after a reload.
- **Storage may be blocked.** Merely reading `window.localStorage` can throw, so the module gets a function
  (`() => localStorage`) and calls it inside `try`, for reading and for writing. No `storage` event listener: an open
  page keeps its language until it is reloaded (edge case in the spec).
- **Phone: one button for both screens.** It sits in a header row above the form and the waiting screen, together with
  the connection status. It is outside the `<form>` and has `type="button"`, so neither a tap nor Enter can submit by
  accident.
- **Phone: a switch only renders again.** `main.ts` keeps the last `PhoneModel` from `onChange` and calls
  `render(model, language)`. The typed values are already in the model, the error is stored as a code, and
  `PhoneSession` is not touched, so nothing can be sent.
- **TV: the language is part of `LobbyView`.** `LobbyScene` already redraws everything in `changing` when the view
  object changes, so `drawHeadings` moves from `create()` into that redraw. No second mechanism is needed.
- **TV: the mirror gets every text the canvas shows**, from the same `strings[view.language]`. Without it E2E could not
  prove criterion 7, because today the mirror holds no headings.
- **TV: `L` is a `window` listener in `main.ts`,** not a Phaser key in the lobby, so it works in every later scene. The
  label belongs to the lobby only.
- **English title.** Measured in Chromium on this laptop, "Locked in the" at 88 px bold is 553 px wide in a 560 px
  column: it fits in two lines, with 7 px to spare. The font is the system one until S-11, so another laptop may wrap it
  into three lines and into the description at y = 316. A guard therefore makes the font smaller in steps of 4 px while
  the title has more than two lines. The Polish title (518 px) stays at 88 px.
- **Other English TV texts fit,** measured the same way: tagline 462 of 560 px, description and Wi‑Fi request two lines
  like in Polish, "and type the code" 192 of 314 px, "Elves in the workshop" ends at x ≈ 1002 (counter from about 1150),
  "Waiting for an elf…" 200 of 249 px.
- **TV label:** right-aligned at x = 1208, y = 34, the counter starts at y = 78. The label starts at x ≈ 1103; the
  widest status pill (Polish, 666 px, centred) ends at x ≈ 973, so they cannot meet.
- **The check imports real files with `node:fs` and a dynamic `import()`,** not `import.meta.glob`. Tried with the
  installed Vitest: it loads a `strings.ts` by path. No type configuration is needed, and the same function can be
  pointed at a temporary folder with broken files.

### Signatures

```ts
// src/shared/i18n/language.ts
export type Language = 'pl' | 'en';
export const DEFAULT_LANGUAGE: Language = 'pl';
export function parseLanguage(value: unknown): Language; // anything unknown → 'pl'
export function otherLanguage(language: Language): Language;

// src/shared/i18n/localizedText.ts
export interface LocalizedText {
  readonly pl: string;
  readonly en: string;
}
export function localizedTextProblem(value: unknown): string | null; // null = valid, otherwise a readable reason
export function localize(text: LocalizedText, language: Language): string;

// src/client/common/languageSetting.ts
export interface LanguageSetting {
  readonly current: Language;
  toggle(): void; // changes `current`, then tries to save it
}
export function createLanguageSetting(
  screen: Role, // 'tv' | 'phone' from wsUrl.ts
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): LanguageSetting;

// src/client/tv/languageKey.ts
export function isLanguageKey(
  event: Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey'>,
): boolean;

// src/client/tv/lobbyView.ts – LobbyView gets `readonly language: Language`
export function lobbyView(model: TvModel, language: Language): LobbyView;

// tests/tooling/translationCheck.ts – every problem starts with the file and the key or place
export const SAME_IN_BOTH: readonly string[]; // intended identical texts; empty today
export function stringsProblems(file: string, strings: unknown, sameInBoth: readonly string[]): string[];
export function contentProblems(file: string, data: unknown, sameInBoth: readonly string[]): string[];
export interface CheckResult {
  files: string[]; // relative, with `/`
  problems: string[];
}
export function checkStringsFiles(root: string): Promise<CheckResult>; // every `strings.ts` below root
export function checkContentFiles(root: string): CheckResult; // every `*.json` below root
```

## Files

| File                                                                   | Change                                                       |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| `src/shared/i18n/language.ts` + `.test.ts`                             | new – language type, default, parsing, the other one         |
| `src/shared/i18n/localizedText.ts` + `.test.ts`                        | new – content text format, validation, choosing              |
| `src/shared/index.ts`                                                  | change – re-export both                                      |
| `tests/tooling/translationCheck.ts` + `.test.ts`                       | new – the checker, its broken examples                       |
| `tests/tooling/translations.test.ts`                                   | new – runs the checker on the real files                     |
| `src/client/common/stringsTesting.ts`, `src/client/tv/strings.test.ts` | **delete** – replaced by the checker                         |
| `src/client/phone/strings.test.ts`                                     | change – only error codes and the greeting stay              |
| `src/client/common/languageSetting.ts` + `.test.ts`                    | new – current language, saved in the browser                 |
| `src/client/phone/strings.ts`, `src/client/tv/strings.ts`              | change – text of the switch; `t` removed                     |
| `src/client/phone/index.html`, `main.ts`, `styles.css`                 | change – header row with the button, rendering in a language |
| `src/client/tv/lobbyView.ts` + `.test.ts`                              | change – takes and holds the language                        |
| `src/client/tv/languageKey.ts` + `.test.ts`                            | new – which key press switches                               |
| `src/client/tv/LobbyScene.ts`, `mirror.ts`, `main.ts`                  | change – headings redrawn, label, full mirror, key and click |
| `tests/e2e/pages.ts`                                                   | change – `en-US` browser, counts WebSockets and sent frames  |
| `tests/e2e/language.spec.ts`                                           | new – language scenarios                                     |
| `README.md`, `ARCHITECTURE.md`, `GDD.md`, module READMEs, `BACKLOG.md` | change – see step 8                                          |

`PROTOCOL.md`, `src/server/` and `content/room-codes.json` do not change.

## Steps

Each step: test first (red), then code (green), `npm run check`, tick the box, commit. A step that turns out bigger than
the workflow's 15–60 minutes is split and noted under "Deviations".

### Shared and the completeness check

- [x] 1. **Language and content text** — tests:
      `language.test.ts`: `pl` and `en` are kept; `null`, `''`, `de`, `EN` and `5` give `pl`; the other one of each.
      `localizedText.test.ts`: `{ pl, en }` is valid; a missing `pl` or `en`, an empty or blank text, a non-string, an
      extra key, an array, `null` and a plain string each give a reason that names the key where there is one;
      `localize` returns the text of the asked language.
      Commit `feat(003): language and bilingual content text in shared`.
- [x] 2. **Completeness check** — tests: `translationCheck.test.ts`, with broken examples; each problem must contain the
      file and the key or place.
      Strings: a key missing in `pl`, and one missing in `en`; an empty and a blank text; a function that ignores its
      value; a function with two values that shows only one; an English function with fewer values than the Polish one
      (the type `typeof pl` allows it); a function without any value; a function that throws; a value that is neither a
      text nor a function; a module without `strings.pl` / `strings.en`; an identical text, and an identical function
      result, fail unless listed; a correct table gives `[]`.
      Content: broken texts at the root, in a nested object and in an array, reported as e.g. `objects[2].name: …`; only
      `pl`; only `en`; an extra key; an identical text; `["MRÓZ"]` gives `[]`.
      Discovery: a temporary folder (`mkdtemp`, removed afterwards) with a nested broken `strings.ts`, a broken text in
      a nested JSON and a JSON file that does not parse: all are found and named (criterion 14).
      `translations.test.ts`: `checkStringsFiles('src/client')` finds at least `phone/strings.ts` and `tv/strings.ts`,
      `checkContentFiles('content')` at least `room-codes.json`, and both have no problems. Roots are built from
      `import.meta.url`, not from the working directory.
      Code: the number of values is the larger `function.length` of the two languages; each value gets its own sample
      (`'7001'`, `'7002'`…), so a lost one is noticed. Delete `stringsTesting.ts` and `tv/strings.test.ts`, whose checks
      are all covered now; `phone/strings.test.ts` keeps the error codes and the greeting, now also "Hi, Ola!".
      Commit `test(003): every text must exist in polish and english`.

### Clients

- [x] 3. **Language setting in the browser** — test: `languageSetting.test.ts` with a fake storage: empty → `pl`; `en`
      saved → `en`; `de` → `pl`; `toggle` changes `current` and saves only `pl` or `en`; a new setting on the same
      storage reads it back; `tv` and `phone` on one storage do not affect each other; with a storage function that
      throws, with `getItem` and with `setItem` throwing, nothing is thrown, the start is `pl` and `toggle` still works
      both ways (criterion 10). The browser's language is never read (criterion 1).
      Commit `feat(003): language setting remembered per screen`.
- [x] 4. **Phone** — tests: `translations.test.ts` covers the new text; `npm run test:e2e` stays green. The behaviour is
      proved in step 6.
      Code: `strings.ts` gets `switchLanguage` (`pl`: "English", `en`: "Polski") and loses `t`. `index.html`: a header
      with `phone-status` and `<button type="button" data-testid="language-button">` above the form. `main.ts`:
      `render(model, language)` writes **all** texts including the labels, `document.title` and
      `document.documentElement.lang`; the button calls `toggle()` and renders the last model again. `styles.css`: the
      button at least 44×44 px, 18 px text; the status may take two lines in the header without moving the form ("Brak
      połączenia – próbuję ponownie…" is 269 px wide and about 210 px are left at 360 px).
      Manual: switch in `npm run dev` with a half-typed name.
      Commit `feat(003): language button on the phone`.
- [x] 5. **TV** — first save Polish screenshots of the current lobby (0 and 6 players, 1280×720) outside the repository,
      as the reference for step 7. Tests:
      `lobbyView.test.ts`: existing cases pass `'pl'`; in `'en'` the connecting and disconnected statuses and the Wi‑Fi
      request are English while code, address, counter and players are the same (criterion 8); `language` is in the
      view.
      `languageKey.test.ts`: `l` and `L` switch; a repeated key, Ctrl+L, Alt+L, Cmd+L, `ł` and other keys do not.
      Code: `strings.ts` gets `switchLanguage` ("English · L" / "Polski · L") and loses `t`. `LobbyScene` draws the
      headings inside the redraw, with the title guard (`getWrappedText().length > 2`), and the label (24 px, `muted`,
      `setInteractive` with a hand cursor), which calls a function passed to the constructor. `mirror.ts` adds
      `tv-title`, `tv-tagline`, `tv-description`, `tv-elves`, `tv-language`, and `tv-go-to` and `tv-type-code` only when
      the address is drawn; `tv-empty` gets its visible text. `main.ts`: one `refresh()` builds the view, writes the
      mirror, the title and `lang`, used by new messages, the key and the click.
      `npm run test:e2e` stays green.
      Commit `feat(003): language switch on the tv`.

### E2E, look and documents

- [x] 6. **E2E: 1 TV + 2 phones** — test: `tests/e2e/language.spec.ts`. In `pages.ts` `openPage` sets `locale: 'en-US'`
      explicitly and registers `page.on('websocket')` **before** `goto`; `socketActivity(page)` returns the number of
      opened sockets and sent frames.
      (a) The form in an `en-US` browser is Polish; with a name and a code typed, "English" changes title, labels,
      buttons, status, page title and `lang`, the button says "Polski" and both fields keep their content; a wrong code
      gives the error, which changes language with the next tap; after a reload the form opens in the chosen language
      (criteria 1–4, 9).
      (b) TV, Ola joined, Kuba still on the form. Ola switches: "Cześć, Ola!" → "Hi, Ola!", Kuba's form and the TV stay
      Polish. Then Kuba joins and the TV lists "Ola", "Kuba" in this order, so Ola never left. Ola's activity is the
      same as before the switch: one socket and one frame, the `join`. Kuba's join is the moment that gives a wrongly
      sent frame time to show up (criteria 5, 6).
      (c) TV with two players: `L` changes every mirrored text, page title and `lang`; code, join address, counter and
      players stay; a canvas screenshot differs from the Polish one; `L` again brings Polish back; a click on the label
      at its place on the canvas does the same; after a reload the TV opens in the chosen language (criteria 1, 7, 9).
      No page or console errors in any of them.
      Commit `test(003): e2e language switch on the tv and phones`.
- [x] 7. **Look at the screenshots** (criterion 15) — a throwaway Playwright script outside the repository, not
      committed.
      `page.routeWebSocket` feeds it made-up messages, so every state is possible without changing the network.
      TV 1280×720, both languages: 0 players; 6 players with 12-letter names; no connection; no network.
      Phone 360×640, both languages: form with both fields; wrong code; `roomFull` (the longest error); no connection;
      waiting screen with a 12-letter name.
      Check by eye: nothing overlaps, is cut or leaves the screen; the Polish TV is the same as the reference from step
      5 except for the label; the language button is at least 44×44 px and away from Join (`boundingBox`).
      Fix what is found. Test: `npm run check` and `npm run test:e2e` after the fixes.
      Commit `fix(003): …` if anything changed, otherwise only the ticked box:
      `docs(003): look checked in both languages`.
- [x] 8. **Documents** — test: `npm run check`, `npm run test:e2e`, `prettier --check` on the changed files.
      `content/rooms/README.md`: the `{ "pl", "en" }` format with an example, what the check catches and what not (a
      text written as a plain string), where the list of identical texts is.
      `ARCHITECTURE.md`: `src/shared/i18n` in the module table and in the imports of both clients, the language as a
      setting of a screen unknown to the server, the completeness check.
      `GDD.md`: the language question in section 9 removed and its answer written next to the bilingual rule at the top,
      with the new puzzle rule: no comparing a word on a phone with a word on the TV.
      `README.md`: status, how to switch the language on the TV and on a phone.
      READMEs in `src/client/common/` (it mentions the deleted test helper), `src/client/tv/`, `src/client/phone/`.
      `BACKLOG.md`: status and links; plan status `Done`.
      Commit `docs(003): how texts and languages work`.

## Traceability

| Criterion                               | Step | Test                                                                  |
| --------------------------------------- | ---- | --------------------------------------------------------------------- |
| 1. Polish at the start                  | 3, 6 | `languageSetting.test.ts`; E2E (a), (c) with `en-US`                  |
| 2. Phone switches everything            | 6    | E2E (a)                                                               |
| 3. Typed values stay                    | 6    | E2E (a)                                                               |
| 4. Error in the new language            | 6    | E2E (a)                                                               |
| 5. Joined player stays, nothing is sent | 6    | E2E (b), `socketActivity`                                             |
| 6. Other screens do not change          | 3, 6 | E2E (b); separate keys in `languageSetting.test.ts`                   |
| 7. TV by key and by click               | 5, 6 | `languageKey.test.ts`; E2E (c)                                        |
| 8. TV status and request                | 5    | `lobbyView.test.ts`                                                   |
| 9. Remembered after a reload            | 3, 6 | `languageSetting.test.ts`; E2E (a), (c)                               |
| 10. Blocked storage, unknown value      | 1, 3 | `language.test.ts`, `languageSetting.test.ts`                         |
| 11. Broken `strings.ts`                 | 2    | `translationCheck.test.ts`, `translations.test.ts`                    |
| 12. Identical texts                     | 2    | `translationCheck.test.ts`, `translations.test.ts`                    |
| 13. Broken content text                 | 1, 2 | `localizedText.test.ts`, `translationCheck.test.ts`                   |
| 14. New files are checked by themselves | 2    | `translationCheck.test.ts` (temporary folder), `translations.test.ts` |
| 15. Nothing overlaps or is cut          | 7    | screenshots by eye; again in the review and the playtest              |

## Risks and questions

### Risks

- **The mirror can differ from the canvas.** Both take the texts from the same table, and E2E (c) checks that the canvas
  changes, but only the screenshots in step 7 prove that each text is drawn in the right place.
- **A room text written as a plain string passes the check.** `"name": "Paczkarnia"` has no `pl` or `en` key, so nothing
  shows that it is a player-facing text. The room schema of S-07 must require `LocalizedText` in such fields.
- **`localize` has no user outside its tests until S-07.** The spec asks for it now; it is one line.
- **A `strings.ts` must load in Node.** It may import types and other texts, but not Phaser or the DOM. True today.
- **Samples are strings.** A text function that calls a number method on its value is reported as throwing. None does
  today.
- **System fonts differ between laptops** until S-11; the guard covers the title, the other texts have more room.

### Questions

Open in the spec or found in the code; answered with the architect's recommendation because of night mode, to be
confirmed by Bartosz.

- [x] **Q1. One saved language per browser or per page?** (a) Separate keys for the TV and the phone page; (b) one key.
      **Answer: (a)**: the spec wants a language per screen, and both pages can be open on the laptop.
- [x] **Q2. Which `L` presses count?** (a) Only `L` without Ctrl, Alt or Cmd; (b) any. **Answer: (a)**: Ctrl+L is the
      address bar and AltGr+L writes "ł".
- [x] **Q3. Where is the phone button?** (a) One button in a header shared by both screens, next to the connection
      status; (b) one inside each screen. **Answer: (a)**: one element, always in the same place, and it cannot submit
      the form.
- [x] **Q4. What if the English title does not fit?** (a) Shrink it only when it needs a third line; (b) always a
      smaller English font; (c) do nothing, because it fits here. **Answer: (a)**: the same look where it fits, safe
      elsewhere.
- [x] **Q5. Does the rule about identical texts cover `content/` too, and what is on the list?** (a) Both places, one
      list of texts, empty at first; (b) only `strings.ts`. **Answer: (a)**: a copied room text is just as wrong.
      "Start" from the spec's example does not exist in the game yet; S-03 adds it if it uses it.
- [x] **Q6. Where is the check?** (a) `tests/tooling/`, with Node file access; (b) `import.meta.glob` in the client
      tests. **Answer: (a)**: no type configuration, and broken files can be tested in a temporary folder.

## ADR

Needed? **No.** No new dependency, no protocol change and no new module boundary: `src/shared/i18n/` is one more pure
folder in `src/shared/`, which both clients may already import.

## Deviations

Small ones, made during the implementation; none changes the scope.

- Step 4: the switch with a half-typed name was not tried by hand in `npm run dev`; E2E (a) in step 6 does it on the built
  game.
- Step 6: the scenario compares all TV texts in one query instead of one assertion per text. Each assertion waits for a
  frame of the canvas, and the first version took 16 s of the 30 s limit.
- Step 7: nothing had to be fixed. One more case was checked: the TV with the wider Verdana font, where the title got
  smaller and stayed in two lines. The guard works for both languages, so on a laptop with a wide system font the Polish
  title gets smaller too.
