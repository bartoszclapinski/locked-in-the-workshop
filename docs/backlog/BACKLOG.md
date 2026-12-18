# Backlog

Kolejność ustala Bartosz. Statusy: `Todo` → `Spec` → `Plan` → `In progress` → `Review` → `Playtest` → `Done`.
Do Wigilii zostało kilka dni, więc cel minimum to **M1: Pakowalnia (prototyp) grywalna w Wigilię**.
M2 i M3 to rozwój po świętach lub na kolejne święta.

## M0 – Fundament (gra „rusza”)

| Nr   | Historyjka                                                                                                   | Status | Spec / Plan |
| ---- | ------------------------------------------------------------------------------------------------------------ | ------ | ----------- |
| S-01 | Szkielet projektu: Vite (TV + telefon), serwer Node z `ws`, `npm run dev` i `npm run start`, ping TV↔telefon | Todo   |             |
| S-02 | Lobby: kod pokoju, QR z adresem IP laptopa, lista dołączonych graczy na TV                                   | Todo   |             |
| S-03 | Wybór elfa na telefonie (6 elfów, kolory, umiejętności), gospodarz naciska Start                             | Todo   |             |
| S-04 | Pokój izometryczny na TV z kafelków (Phaser 4), elfy na startowych kratkach                                  | Todo   |             |
| S-05 | Pad na telefonie: krzyżak 45°, ruch po kratkach z kolizjami, widoczny na TV                                  | Todo   |             |
| S-06 | Powrót po zerwaniu połączenia (sessionToken), ten sam elf                                                    | Todo   |             |

## M1 – Pakowalnia, prototyp (plik 01) – cel na Wigilię

| Nr   | Historyjka                                                                                      | Status | Spec / Plan |
| ---- | ----------------------------------------------------------------------------------------------- | ------ | ----------- |
| S-07 | Silnik pokoju z JSON: obiekty, warunki, efekty; `content/rooms/pakowalnia-v1.json`              | Todo   |             |
| S-08 | Lupa i panele prywatne: „Obok ciebie”, zbliżenie tylko na telefonie, komunikat „nie dla ciebie” | Todo   |             |
| S-09 | Umiejętności: Siłacz pcha skrzynię, Mały wchodzi do szybu, Tłumacz czyta runy, Latarka UV       | Todo   |             |
| S-10 | Sejf z klawiaturą na telefonie, klucz, drzwi, ekran „Pokój ukończony” z czasem                  | Todo   |             |
| S-11 | Grafika: kafelki, obiekty i 6 elfów zgodnie z `docs/design/`, HUD (nazwa, timer, sejf)          | Todo   |             |
| S-12 | Start „rodzinny”: jedna komenda, wypisanie IP, instrukcja dla rodziny, test na TV               | Todo   |             |

## M2 – Pakowalnia, wersja docelowa (plik 02)

| Nr   | Historyjka                                                      | Status | Spec / Plan |
| ---- | --------------------------------------------------------------- | ------ | ----------- |
| S-13 | Płyty naciskowe (Prąd) zależne od liczby graczy                 | Todo   |             |
| S-14 | Kartki listu i przedmioty noszone (regał, stanowiska kolorów)   | Todo   |             |
| S-15 | Taśma: segmenty, obracanie, schemat przy pulpicie               | Todo   |             |
| S-16 | Waga: losowe wagi, tylko niosący widzi                          | Todo   |             |
| S-17 | Wysyłka: skaner, etykiety z cyframi, kod drzwi dyktowany        | Todo   |             |
| S-18 | Poziomy trudności Łatwy/Normalny/Trudny i skalowanie 2–6 graczy | Todo   |             |
| S-19 | Elf Pomocnik: podpowiedź po czasie bez postępu                  | Todo   |             |

## M3 – Duży poziom „Noc przed Wigilią” (plik 03)

| Nr   | Historyjka                                                                        | Status | Spec / Plan |
| ---- | --------------------------------------------------------------------------------- | ------ | ----------- |
| S-20 | Mapa 30×20 z kafelkiem 44 px, ciemność nad zamkniętymi skrzydłami                 | Todo   |             |
| S-21 | Stajnia reniferów (karmienie w kolejności, imiona na TV, wskazówki na telefonach) | Todo   |             |
| S-22 | Kotłownia (latarka przechodzi z rąk do rąk, zawory, runy)                         | Todo   |             |
| S-23 | Sortownia listów (szuflady, list noszony do stajni, winda na parę)                | Todo   |             |
| S-24 | Hala: części sań, finał z dźwigniami trzymanymi jednocześnie                      | Todo   |             |
| S-25 | Zapis i wznowienie stanu (przerwa na pierogi), licznik „do północy”               | Todo   |             |

## M4 – Szlif

| Nr   | Historyjka                                | Status | Spec / Plan |
| ---- | ----------------------------------------- | ------ | ----------- |
| S-26 | Dźwięk i muzyka na TV, wibracje telefonów | Todo   |             |
| S-27 | Trasa do sań między pokojami (miniatury)  | Todo   |             |
| S-28 | Playtest z rodziną i poprawki czytelności | Todo   |             |
