# src/server

Node server: HTTP (files from `dist/` in `--prod` mode), WebSocket `/ws`, lobby and room code, player sessions,
the `tick` loop, saving to `saves/`. It calls the game rules from `src/shared/` and contains none itself. After S-02: static files, `/` redirect, WebSocket roles, heartbeat,
lobby (`hub.ts`), room code from `content/`, laptop address for the QR code (`lanAddresses.ts`), startup banner.
