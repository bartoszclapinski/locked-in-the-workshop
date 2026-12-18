# 0002. Lokalny serwer Node z WebSocketem na laptopie

- Status: Accepted
- Data: 2026-12-18

## Kontekst

Gra odbywa się w domu, laptop jest podłączony do TV przez HDMI, wszystkie telefony są w tym samym Wi‑Fi.
Ruch krzyżakiem wymaga małych opóźnień. Nie chcemy hostingu ani kosztów.

## Decyzja

Serwer Node (`ws`) na laptopie, port 3000, nasłuch na `0.0.0.0`. Serwuje pliki TV i telefonu oraz WebSocket.
TV to przeglądarka na tym samym laptopie.

## Rozważane opcje

- Lokalny WebSocket – najmniejsze opóźnienie, działa bez internetu. Minus: laptop musi być w sieci domowej.
- Serwer w internecie – gra też na danych komórkowych. Minus: hosting, koszt, opóźnienie, wdrażanie.
- WebRTC peer‑to‑peer – bez serwera gry, ale złożone i i tak wymaga sygnalizacji.
- Server‑Sent Events + POST – prostsze, ale dwa kanały i większe opóźnienie wejścia.

## Konsekwencje

Router nie może izolować klientów Wi‑Fi (sieć gości często to robi). Firewall laptopa musi przepuścić port 3000
(pierwsze uruchomienie na Windows pokaże okno zgody). Hosting można dodać później bez zmiany protokołu.
