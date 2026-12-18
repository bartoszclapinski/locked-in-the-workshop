# content/rooms

Rooms as JSON (ADR 0004). The schema is defined by story S-07. Every room has a playthrough test.
Planned: `packing-room-v1.json` (prototype), `packing-room.json` (final), `night-before-christmas-eve.json`.

## Player-facing texts

Every text a player sees or hears is an object with both languages next to each other, both filled in and nothing else:

```json
{ "name": { "pl": "Pakowalnia", "en": "Packing Room" } }
```

`npm run test` checks every JSON file in `content/`, at any depth and with nothing to register. It fails and names the
file and the place (e.g. `rooms/packing-room.json: objects[2].name`) when a language is missing or blank, when there is
another key, or when both texts are identical. Texts that are meant to be identical go on the `SAME_IN_BOTH` list in
`tests/tooling/translationCheck.ts`.

**Not caught:** a text written as a plain string (`"name": "Pakowalnia"`), because nothing shows that it is meant for
players. The room schema (S-07) must require the format above in such fields (`LocalizedText` in `src/shared/i18n/`).
