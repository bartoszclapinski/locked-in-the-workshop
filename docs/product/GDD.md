# Game Design Document – Zamknięci w Warsztacie

Źródło: projekt w `docs/design/` (pliki 01–03 i notatki w `uploads/`). Jeśli ten dokument i projekt
się różnią, **projekt wygrywa** – popraw ten dokument.

## 1. Pętla gry

Lobby (QR + kod) → wybór elfa → pokój (rozwiązywanie zagadek) → ekran ukończenia → trasa do sań →
kolejny pokój / skrzydło → finał: wszyscy trzymają dźwignie i sanie ruszają.

## 2. Sterowanie (telefon)

- **Krzyżak obrócony o 45°** – każda strzałka to jeden kierunek po kratkach izometrycznych. Jeden ruch = jedna kratka.
- **Akcja** – kontekstowa: pchnij, nakarm, zabierz, połóż, świeć, start.
- **Lupa** – zbliżenie obiektu obok elfa, widoczne tylko na tym telefonie.
- Ekrany specjalne: klawiatura sejfu/zamka, ogromny przycisk dźwigni (finał), lista „Obok ciebie”.
- Dev: klawiatura (strzałki, spacja = Akcja, Enter = Lupa, cyfry przy sejfie).

## 3. Elfy i umiejętności

| Kolor        | Umiejętność  | Co umie                            | Odcień (oklch h) |
| ------------ | ------------ | ---------------------------------- | ---------------- |
| Czerwony     | Siłacz       | Przesuwa ciężkie skrzynie          | 25               |
| Pomarańczowy | Złota rączka | Naprawia zepsute mechanizmy        | 60               |
| Żółty        | Mały         | Wchodzi do szybów wentylacyjnych   | 95               |
| Zielony      | Latarka UV   | Widzi znaki ukryte w ultrafiolecie | 150              |
| Niebieski    | Tłumacz run  | Czyta stare runy elfów             | 245              |
| Fioletowy    | Słuch        | Słyszy, co tyka w mechanizmach     | 305              |

Przy mniej niż 6 graczach umiejętności niewybranych elfów muszą być niepotrzebne albo przejmowane
(do ustalenia w specu skalowania).

## 4. Klocki zagadek (do składania pokoi)

- kod z cyfr rozrzuconych po obiektach, każdy widzi na telefonie jedną cyfrę
- płyty naciskowe – kilka osób musi stać jednocześnie
- skrzynia pchana przez Siłacza (lub przez dwie osoby naraz)
- ciemny pokój, latarkę ma jedna osoba (na TV widać tylko oświetlony obszar)
- lustra obracane, by poprowadzić promień
- sekwencja kolorów/dźwięków rozdzielona między graczy
- symbole na ścianie czytelne tylko dla Tłumacza run
- przedmioty noszone między miejscami (paczka, list, segment taśmy)

## 5. Pokój 1 – prototyp (plik 01)

Pakowalnia, 4 pokoje w serii. Rozwiązanie: Siłacz odsuwa skrzynię → Mały wchodzi do szybu →
Tłumacz czyta runy → Latarka świeci na prezent → kartka na stole → sejf (4 cyfry: 4, 7, 1, 9 w prototypie) → drzwi.
Komunikaty „nie dla ciebie” wskazują, kto może pomóc („Runy przeczyta tylko Niebieski”).

## 6. Pokój 1 – wersja docelowa (plik 02)

16×12 kratek, 15–25 min. Cel: wysłać prezenty z listu i otworzyć drzwi do stajni.
Etapy: 1 Prąd (płyty) → 2 List (kartki) → 3 Taśma (schemat przy pulpicie) → 4 Waga (tylko niosący widzi wagę)
→ 5 Wysyłka (etykiety z cyframi) → 6 Drzwi (kod dyktowany).

Poziomy trudności (jeden parametr skaluje cały pokój):

|         | Łatwy                 | Normalny                      | Trudny                                   |
| ------- | --------------------- | ----------------------------- | ---------------------------------------- |
| Prąd    | 2 płyty, 2 s          | płyty wg liczby graczy, 3 s   | wejście w tej samej sekundzie            |
| List    | 3 zabawki, bez zmyłek | 4 zabawki, 4 zmyłki           | 5 zabawek, przecięte kartki              |
| Taśma   | 2 luki, schemat na TV | 3 luki, schemat przy pulpicie | 4 luki i segmenty‑zmyłki                 |
| Waga    | 4 paczki              | 6 paczek                      | 8 paczek, jedna zbędna                   |
| Wysyłka | błąd nic nie kosztuje | błąd cofa prezenty            | kolejność widzi tylko osoba przy tablicy |
| Kod     | 3 cyfry               | 4 cyfry                       | 5 cyfr                                   |

Skalowanie: 2–3 osoby – dwie płyty, zadania środkowe po kolei (~25 min); 4 osoby – trzy płyty;
5–6 osób – trzy płyty, trzy zadania środkowe naraz. Wagi losowane przy każdym starcie.

## 7. Duży poziom „Noc przed Wigilią” (plik 03)

Mapa 30×20 kratek na jednym ekranie (kafelek 44 px), hala z saniami pośrodku, cztery skrzydła.
Na start otwarte dwa, reszta wyłania się z ciemności.

| Skrzydło          | Start     | Potrzebuje                   | Daje                                     |
| ----------------- | --------- | ---------------------------- | ---------------------------------------- |
| Pakowalnia        | otwarta   | –                            | płozę i paczkę z kluczem do kotłowni     |
| Stajnia reniferów | otwarta   | listu z sortowni (na koniec) | latarkę od razu, uprząż na koniec        |
| Kotłownia         | zamknięta | klucza i latarki             | dzwonki i parę do windy                  |
| Sortownia listów  | zamknięta | pary (winda i drzwi)         | mapę trasy i list do stajni              |
| Hala główna       | zawsze    | 4 części sań                 | finał: 6 dźwigni trzymanych jednocześnie |

Dodatki: Elf Pomocnik rzuca podpowiedź po kilku minutach bez postępu; zapis stanu (zdobyta część zostaje,
można zrobić przerwę na pierogi); licznik „do północy”.

## 8. Ekrany TV

Lobby (QR, adres i kod np. „MRÓZ”, lista elfów, start z telefonu gospodarza), pokój z HUD (nazwa pokoju,
timer, stan sejfu/postęp), ekran „Pokój ukończony”, trasa do sań (miniatury pokoi), finał.

## 9. Otwarte pytania

- Co robią umiejętności, gdy gra mniej niż 6 osób?
- Jak wybierany jest gospodarz (pierwszy telefon?) i jak zmienia się poziom trudności?
- Dźwięk: muzyka w tle tylko na TV? Wibracje telefonu przy „tylko ty to widzisz”?
