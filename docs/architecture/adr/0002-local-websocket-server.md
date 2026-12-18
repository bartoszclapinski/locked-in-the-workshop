# 0002. Local Node server with WebSocket on the laptop

- Status: Accepted
- Date: 2026-12-18

## Context

The game is played at home, the laptop is connected to the TV via HDMI, and all phones are on the same Wi‑Fi.
D-pad movement needs low latency. We want no hosting and no costs.

## Decision

A Node server (`ws`) on the laptop, port 3000, listening on `0.0.0.0`. It serves the TV and phone files and the WebSocket.
The TV is a browser on the same laptop.

## Options considered

- Local WebSocket – lowest latency, works without internet. Minus: the laptop must be on the home network.
- Internet server – also works on mobile data. Minus: hosting, cost, latency, deployment.
- WebRTC peer-to-peer – no game server, but complex and still requires signaling.
- Server-Sent Events + POST – simpler, but two channels and higher input latency.

## Consequences

The router must not isolate Wi‑Fi clients (guest networks often do). The laptop's firewall must allow port 3000
(the first run on Windows shows a permission dialog). Hosting can be added later without changing the protocol.
