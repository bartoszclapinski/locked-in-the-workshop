# src/client/common

Browser code shared by the TV and the phone: the reconnecting WebSocket connection (`connection.ts`, backoff,
URL; `drop` and `renew` replace a socket that may be dead), the language of the screen (`languageSetting.ts`), the design palette with the elf colors, and the names of elves and levels (`strings.ts`). No Node APIs, no server imports.
