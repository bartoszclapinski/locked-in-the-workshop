# Zamknięci w Warsztacie – instrukcja

[In English](en.md) · [Wróć do README](../../README.pl.md)

Bez spoilerów: instrukcja nie zdradza żadnych rozwiązań.

- [Co jest potrzebne](#co-jest-potrzebne)
- [Uruchomienie gry](#uruchomienie-gry)
- [Dołączanie](#dołączanie)
- [Elfy](#elfy)
- [Gra](#gra)
- [Poziomy trudności](#poziomy-trudności)
- [Przerwy i zapis](#przerwy-i-zapis)
- [Porady dla gospodarza](#porady-dla-gospodarza)
- [Gdy coś nie działa](#gdy-coś-nie-działa)

## Co jest potrzebne

- **2–6 graczy**, każdy z telefonem, który ma przeglądarkę. Żadna aplikacja nie jest potrzebna.
- **Komputer.** W Windows (64-bitowym) niczego nie trzeba instalować. W macOS i Linuksie potrzebny jest [Node.js](https://nodejs.org) 22.12 lub nowszy.
- **Telewizor lub duży monitor**, najlepiej podłączony do komputera kablem HDMI.
- **Jedna sieć Wi‑Fi** dla komputera i wszystkich telefonów, ale nie sieć dla gości. Internet jest potrzebny tylko do pobrania gry.

## Uruchomienie gry

**Windows**

1. Pobierz plik dla Windows z [najnowszego wydania](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest).
2. Kliknij go prawym przyciskiem, wybierz **Wyodrębnij wszystkie** i otwórz nowy folder.
3. Kliknij dwa razy **PLAY.cmd**. Otworzy się czarne okno, a po chwili przeglądarka z grą. Czarnego okna nie zamykaj, dopóki gracie.
4. Gdy Windows zapyta o sieć, zezwól na **sieci prywatne**.

**macOS i Linux:** rozpakuj plik, otwórz terminal w jego folderze i wpisz `sh play.sh`.

**Na telewizorze:**

| Klawisz | Co robi                                            |
| ------- | -------------------------------------------------- |
| **F11** | włącza i wyłącza pełny ekran                       |
| **L**   | polski albo angielski                              |
| **M**   | włącza i wyłącza muzykę; pozostałe dźwięki zostają |

Dźwięk włącza się po pierwszym kliknięciu lub naciśnięciu klawisza. Żeby zakończyć grę, zamknij czarne okno.

## Dołączanie

![Poczekalnia na telewizorze](../images/lobby-pl.jpg)

1. Połącz telefon z tym samym Wi‑Fi i zeskanuj kod QR. Możesz też wpisać adres, który stoi obok niego, a potem cztery litery.
2. Każdy ekran ma własny język, więc jedna rodzina może grać w dwóch. Język zmieniasz przyciskiem na górze strony.
3. Wpisz imię i naciśnij **Dołącz**. Wybierz elfa, a potem naciśnij **Gotowe**.
4. Kto dołączył pierwszy, jest **gospodarzem**. Wybiera poziom trudności i naciska **Start**, gdy wszyscy są gotowi.

Po starcie nikt nowy nie dołączy, dopóki gra się nie skończy.

## Elfy

| Elf                            | Co umie tylko ten elf       |
| ------------------------------ | --------------------------- |
| 🔴 Czerwony – Siłacz           | Przesuwa ciężkie skrzynie   |
| 🟠 Pomarańczowy – Złota rączka | Naprawia zepsute mechanizmy |
| 🟡 Żółty – Mały                | Wchodzi do szybów           |
| 🟢 Zielony – Latarka UV        | Widzi ukryte znaki          |
| 🔵 Niebieski – Tłumacz run     | Czyta stare runy elfów      |
| 🟣 Fioletowy – Słuch           | Słyszy, co tyka w środku    |

Gdy graczy jest mniej niż sześciu, nic nie przepada: umiejętności elfa, którego nikt nie wybrał, może użyć każdy.

## Gra

![Telefon: pad, zbliżenie tylko dla ciebie, wskazówka, kto może pomóc, i klawiatura](../images/phones-pl.png)

- **Strzałki** – jedno naciśnięcie to jeden krok. Przytrzymaj strzałkę, żeby iść dalej. Elfy nie przechodzą przez siebie.
- **Akcja** – używa tego, co stoi obok elfa: przesuwa, otwiera, podnosi, kładzie.
- **Lupa** – pokazuje to z bliska, **tylko na twoim telefonie**. Powiedz innym, co widzisz!
- **Pokój jest ukończony**, gdy elf wyjdzie przez otwarte drzwi. Potem gospodarz prowadzi wszystkich do następnego.
- **Nie da się przegrać.** Pomyłka kosztuje najwyżej kilka sekund, a zegar tylko mierzy czas.

![Mapa fabryki między dwoma pokojami](../images/map-pl.jpg)

## Poziomy trudności

| Poziom       | Dla kogo                                                                    |
| ------------ | --------------------------------------------------------------------------- |
| **Łatwy**    | na pierwszą grę i dla rodzin z dziećmi: krótsze kody i jaśniejsze wskazówki |
| **Normalny** | dla graczy, którzy znają już sterowanie i lubią pogłówkować                 |
| **Trudny**   | dłuższe kody, fałszywe tropy, a telefon nie mówi, który elf może pomóc      |

Kody są inne w każdej grze, więc można zagrać jeszcze raz.

## Przerwy i zapis

Gra zapisuje się sama po każdym ukończonym pokoju, a telewizor o tym mówi. Wtedy można wszystko wyłączyć. Następnym razem uruchomcie grę
tak samo i dołączcie; gospodarz wybiera **Gramy dalej**. Mogą grać inne osoby i inne elfy. Pokój przerwany w połowie zaczyna się od początku.

Zapisana gra jest jedna. Leży w folderze gry, w `game/saves`. Nową wersję gry rozpakuj do nowego folderu; żeby grać dalej, skopiuj do niego `game/saves`.

## Porady dla gospodarza

- Wypróbuj grę, zanim przyjdą goście: uruchom ją, połącz dwa telefony i przejdź pierwszy pokój.
- Podłącz laptopa do ładowarki i wyłącz usypianie. Nie zamykaj klapy.
- Czytajcie notatki na głos, a dzieci niech same czytają swoje telefony. Każdy elf kiedyś się przyda.
- Utknęliście? Niech każdy jeszcze raz obejdzie pokój z Lupą i obejrzy wszystko. Porównajcie, co kto widzi.

## Gdy coś nie działa

### Windows mnie ostrzega

Gra jest darmowa i nie ma płatnego podpisu, więc Windows może pokazać „System Windows ochronił ten komputer” albo zapytać, czy uruchomić pobrany plik.
Jeśli plik pochodzi z podanej wyżej strony, wybierz **Więcej informacji** → **Uruchom mimo to** albo **Uruchom**.

### Telefon nie otwiera strony

1. Czy telefon jest w **tym samym Wi‑Fi** co komputer? Nie w sieci dla gości i nie na danych komórkowych. Na obu wyłącz VPN.
2. Pytanie Windows o sieć skończyło się przyciskiem „Anuluj”? Otwórz _Zapora Windows Defender → Zezwalaj aplikacji_ i zezwól Node.js na sieci **prywatne**.
3. Windows może uważać wasze Wi‑Fi za sieć publiczną: _Ustawienia → Sieć i internet → Wi‑Fi → wasza sieć → Prywatna_.
4. W czarnym oknie może być kilka adresów przy „Phones”. Wpisuj w telefonie kolejne. Gdy któryś zadziała, użyjcie go na wszystkich telefonach.

### Pozostałe

- **„Port 3000 is busy”.** Gra pewnie już działa. Zamknij drugie czarne okno.
- **Telefon się zablokował albo stracił połączenie.** Odblokuj go albo otwórz ten sam adres w tej samej przeglądarce. Twój elf czeka. Przed startem czeka tylko minutę; potem dołącz jeszcze raz.
- **Dwoje graczy na jednym telefonie lub w jednej przeglądarce** ma wspólne miejsce, które przejmuje nowsza strona. Każdy potrzebuje własnego telefonu.
- **Telewizor milczy.** Kliknij raz w stronę albo naciśnij klawisz i sprawdź, czy komputer wysyła dźwięk do telewizora.
- **Obraz się zacina.** Zamknij inne programy albo otwórz na komputerze `http://localhost:3000/tv/?picture=720`.
- **Obraz jest ucięty na brzegach.** W ustawieniach telewizora wybierz rozmiar obrazu 1:1 („Just Scan”, „Dopasuj do ekranu”).
- **Nie masz kabla HDMI?** Niektóre telewizory otworzą grę we własnej przeglądarce: wpisz adres telefonów, ale z końcówką `/tv/` zamiast `/phone/`. Obraz jest gorszy niż przez kabel.
- **Nic nie pomaga.** Zamknij czarne okno i uruchom grę jeszcze raz. Ukończone pokoje są zapisane. Dalej nic? [Napisz do nas](https://github.com/bartoszclapinski/locked-in-the-workshop/issues), co widać w czarnym oknie.
