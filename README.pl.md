<div align="center">

# 🎄 Zamknięci w Warsztacie

**Świąteczny escape room na telewizor i telefony, w którym gracie razem.**

2–6 graczy · 10 pokoi · po polsku i po angielsku · bez kont, bez instalowania aplikacji, bez internetu w czasie gry

[**⬇ Pobierz**](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest) · [**🌍 Strona**](https://bartoszclapinski.github.io/locked-in-the-workshop/pl/) · [**📖 Instrukcja**](docs/manual/pl.md) · [**🇬🇧 In English**](README.md)

![Dwoje graczy pomaga sobie nawzajem: jeden przesuwa skrzynię, drugi czyta cyfrę, którą widać tylko na jego telefonie](docs/images/gameplay.gif)

</div>

Jest noc przed Wigilią, a elfy są zamknięte w fabryce Mikołaja. Telewizor pokazuje pokój.
Telefon jest padem, a do tego pokazuje rzeczy, których **nie widzi nikt inny**: cyfrę za skrzynią, wiadomość zapisaną
runami, znak widoczny tylko pod lampą UV. W pojedynkę nikt stąd nie wyjdzie, więc rozmawiajcie ze sobą!

## Co jest w grze

- **Dziesięć pokoi na czterech piętrach**, od Pakowalni po Sypialnię Mikołaja, i zakończenie, na które warto poczekać.
- **Sześć elfów i sześć umiejętności.** Jeden przesuwa ciężkie skrzynie, inny czyta runy, jeszcze inny wchodzi do szybów…
- **Trzy poziomy trudności** i nowe kody w każdej grze.
- **Nie da się przegrać.** Pomyłka kosztuje najwyżej kilka sekund, a zegar tylko mierzy czas.
- **Można robić przerwy.** Gra zapisuje się sama po każdym pokoju.
- **Wszystko zostaje w domu.** Gra działa na waszym komputerze i łączy się tylko z telefonami w waszym Wi‑Fi.

|                                                          |                                                                 |                                                            |
| :------------------------------------------------------: | :-------------------------------------------------------------: | :--------------------------------------------------------: |
| ![Magazyn paczek](docs/images/room-parcel-warehouse.jpg) |   ![Stajnia reniferów](docs/images/room-reindeer-stable.jpg)    |       ![Kotłownia](docs/images/room-boiler-room.jpg)       |
|                      Magazyn paczek                      |                        Stajnia reniferów                        |                         Kotłownia                          |
|  ![Warsztat zabawek](docs/images/room-toy-workshop.jpg)  | ![Piernikowa kuchnia](docs/images/room-gingerbread-kitchen.jpg) | ![Sypialnia Mikołaja](docs/images/room-santas-bedroom.jpg) |
|                     Warsztat zabawek                     |                       Piernikowa kuchnia                        |                     Sypialnia Mikołaja                     |

## Zagraj w 5 minut

**Potrzebne są:** komputer, podłączony do niego telewizor lub duży monitor i telefon dla każdego gracza. Wszystko w tym samym Wi‑Fi.

### Windows

1. Pobierz **`locked-in-the-workshop-…-windows.zip`** z [najnowszego wydania](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest).
2. Kliknij plik prawym przyciskiem → **Wyodrębnij wszystkie**. Z wnętrza pliku ZIP gra nie ruszy.
3. Kliknij dwa razy **`PLAY.cmd`**. Jeśli Windows ostrzega przed pobranym plikiem, zajrzyj do [instrukcji](docs/manual/pl.md#windows-mnie-ostrzega).
4. Jeśli Windows zapyta o sieć, zezwól na **sieci prywatne**. Inaczej telefony się nie połączą.
5. Gra otworzy się w przeglądarce. Naciśnij **F11**, żeby zajęła cały ekran.

Niczego nie trzeba instalować. Żeby usunąć grę, wystarczy skasować jej folder.

### macOS i Linux

1. Zainstaluj [Node.js](https://nodejs.org) w wersji 22.12 lub nowszej.
2. Pobierz **`locked-in-the-workshop-…-mac-linux.zip`** z [najnowszego wydania](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest) i rozpakuj.
3. Otwórz terminal w rozpakowanym folderze i wpisz `sh play.sh`.

### Dołączcie telefonami

![Poczekalnia na telewizorze: kod QR i elfy, które już dołączyły](docs/images/lobby-pl.jpg)

Zeskanuj aparatem kod QR, wpisz imię, wybierz elfa i naciśnij **Gotowe**.
Ten, kto dołączył pierwszy, naciska **Start**.

![Cztery ekrany telefonu: pad, prywatne zbliżenie, wskazówka, kto może pomóc, i klawiatura sejfu](docs/images/phones-pl.png)

Strzałkami chodzisz, **Akcja** używa tego, co stoi obok elfa, a **Lupa** pokazuje to z bliska, tylko tobie.

**Coś nie działa?** W [instrukcji](docs/manual/pl.md) są zasady, porady i [rozwiązania częstych problemów](docs/manual/pl.md#gdy-coś-nie-działa).

## Na czym sprawdzona

Windows 10 i telefony z Androidem. Na iPhonie, macOS i Linuksie powinna działać, bo jest stroną internetową, ale nikt nie przeszedł
tam jeszcze całej gry. Jeśli spróbujesz, [napisz, jak poszło](https://github.com/bartoszclapinski/locked-in-the-workshop/issues).

## Dla programistów

Opis kodu jest po angielsku: [README](README.md#for-developers) i [Development guide](docs/DEVELOPMENT.md).

## Licencja

Kod jest na [licencji MIT](LICENSE), a czcionki Fredoka i Rubik na [SIL Open Font License](assets/fonts/).

<div align="center">

![Mikołaj przelatuje obok księżyca i nad dachami](docs/images/sleigh.gif)

**Wesołych Świąt!**

</div>
