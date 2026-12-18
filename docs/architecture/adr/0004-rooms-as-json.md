# 0004. Pokoje opisane w JSON

- Status: Accepted
- Data: 2026-12-18

## Kontekst

Najwięcej czasu zajmie wymyślanie zagadek, nie kod. Pokoje (Pakowalnia, Stajnia, Kotłownia, Sortownia, Hala)
składają się z tych samych klocków.

## Decyzja

Pokój to plik `content/rooms/<id>.json`: kafelki, obiekty, warunki i efekty. Silnik zna typy warunków i efektów,
ale nie zna konkretnych pokoi. Schemat walidowany przy starcie serwera i w testach.

## Konsekwencje

Nowy pokój nie wymaga zmian w kodzie, chyba że potrzebny jest nowy typ klocka (wtedy spec + test).
Poziom trudności i liczba graczy to parametry pokoju, nie osobne pliki.
