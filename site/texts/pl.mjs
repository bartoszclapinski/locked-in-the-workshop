export default {
  lang: 'pl',
  title: 'Zamknięci w Warsztacie',
  description:
    'Darmowy świąteczny escape room na telewizor i telefony. 2–6 graczy, dziesięć pokoi, po polsku i po angielsku. Bez aplikacji i bez konta.',
  otherLanguage: 'In English',
  nav: { home: 'Gra', manual: 'Instrukcja', download: 'Pobierz', code: 'Kod na GitHubie' },
  hero: {
    heading: 'Zamknięci w Warsztacie',
    lead: 'Świąteczny escape room dla całej rodziny. Telewizor pokazuje pokój, a każdy telefon coś, czego nie widzą inni. Bez rozmowy się nie uda.',
    facts: '2–6 graczy. Dziesięć pokoi. Za darmo, bez aplikacji i bez konta.',
    download: 'Pobierz grę',
    manual: 'Przeczytaj instrukcję',
    tryIt:
      'Spróbuj tutaj: sejf otwierają cztery cyfry. Dotykaj rzeczy w pokoju i zmieniaj elfy na telefonie.',
    roomAlt: 'Pakowalnia: tablica z runami, duży prezent, skrzynia obok szybu, stół z kartką i sejf',
  },
  toy: {
    whose: 'Czyj to telefon?',
    connected: 'Połączono',
    digit: 'cyfra {n} z 4',
    only: 'Pomoże tylko {elf}',
    things: {
      runes: 'Ściana z runami',
      present: 'Duży prezent',
      shaft: 'Szyb wentylacyjny',
      table: 'Stół z kartką',
      safe: 'Sejf',
    },
    seen: {
      table: ['Lista na dziś', 'Kod sejfu zaczyna się od:'],
      runes: ['Runy elfów', '„Kto to czyta, zna drugą cyfrę kodu”'],
      present: ['Latarka UV', 'Na kokardzie coś świeci pod lampą'],
      shaft: ['W szybie', 'Między kurzem leży zwinięta karteczka'],
    },
    unseen: {
      runes: ['Dziwne znaki', 'Nic z tego nie rozumiesz.'],
      present: ['Duży prezent', 'Na kokardzie coś jest, ale gołym okiem tego nie widać.'],
      shaft: ['Za wąsko', 'Głowa się mieści, reszta już nie.'],
    },
    safe: ['Sejf', 'Wpisz 4 cyfry i naciśnij OK.'],
    clear: 'Wyczyść',
    wrong: 'Nic się nie dzieje. Rozejrzyj się jeszcze raz.',
    open: [
      'Klik! Sejf otwarty.',
      'A teraz wyobraź sobie, że każdy elf to inna osoba na kanapie i nikt nie może zajrzeć w twój telefon. Na tym polega ta gra.',
    ],
    again: 'Schowaj cyfry od nowa',
  },
  elves: {
    strongman: ['Czerwony', 'Siłacz', 'Przesuwa ciężkie skrzynie'],
    handyman: ['Pomarańczowy', 'Złota rączka', 'Naprawia zepsute mechanizmy'],
    tiny: ['Żółty', 'Mały', 'Wchodzi do szybów'],
    uvTorch: ['Zielony', 'Latarka UV', 'Widzi ukryte znaki'],
    runeReader: ['Niebieski', 'Tłumacz run', 'Czyta stare runy elfów'],
    keenEar: ['Fioletowy', 'Słuch', 'Słyszy, co tyka w środku'],
  },
  film: {
    heading: 'Jeden pokój, wiele tajemnic',
    text: 'Emma odsuwa skrzynię. Pod nią jest szyb, w którym zmieści się tylko mała Mia, więc cyfrę widać tylko na telefonie Mii. Emma dowiaduje się, że jest za duża, i musi zapytać.',
    alt: 'Telewizor i dwa telefony w czasie gry',
  },
  rooms: {
    heading: 'Dziesięć pokoi, od parteru po strych',
    text: 'W każdym pokoju czeka inny rodzaj zagadki. Oto sześć z nich; pozostałe to niespodzianka.',
    names: {
      'parcel-warehouse': 'Magazyn paczek',
      'reindeer-stable': 'Stajnia reniferów',
      'boiler-room': 'Kotłownia',
      'toy-workshop': 'Warsztat zabawek',
      'gingerbread-kitchen': 'Piernikowa kuchnia',
      'santas-bedroom': 'Sypialnia Mikołaja',
    },
  },
  good: {
    heading: 'Na wspólny wieczór w domu',
    points: [
      ['Nie da się przegrać', 'Pomyłka kosztuje najwyżej kilka sekund, a zegar tylko mierzy czas.'],
      ['Dzieci też grają', 'Są trzy poziomy. Na łatwym kody są krótkie, a wskazówki jasne.'],
      [
        'Przerwa na kolację',
        'Gra zapisuje się po każdym pokoju. Możecie dokończyć jutro, nawet w innym składzie.',
      ],
      [
        'Wszystko zostaje w domu',
        'Gra działa na waszym komputerze i łączy się tylko z telefonami w waszym Wi‑Fi.',
      ],
    ],
  },
  download: {
    heading: 'Zagrajcie dziś wieczorem',
    need: 'Potrzebne są: komputer, podłączony do niego telewizor lub duży monitor i telefon dla każdego gracza. Wszystko w tym samym Wi‑Fi.',
    windows: {
      name: 'Windows',
      button: 'Pobierz dla Windows',
      size: '34 MB, wersja 64-bitowa. Niczego nie trzeba instalować.',
      steps: [
        'Kliknij plik prawym przyciskiem i wybierz <b>Wyodrębnij wszystkie</b>.',
        'W nowym folderze kliknij dwa razy <b>PLAY.cmd</b>.',
        'Jeśli Windows zapyta, zezwól na <b>sieci prywatne</b>.',
        'Każdym telefonem zeskanuj kod QR z telewizora.',
      ],
    },
    other: {
      name: 'macOS i Linux',
      button: 'Pobierz dla macOS i Linuksa',
      size: 'Mniej niż 1 MB. Wymaga Node.js 22.12 lub nowszego.',
      steps: [
        'Zainstaluj <a href="https://nodejs.org">Node.js</a>.',
        'Rozpakuj plik i otwórz terminal w jego folderze.',
        'Wpisz <code>sh play.sh</code>.',
        'Każdym telefonem zeskanuj kod QR z telewizora.',
      ],
    },
    tested:
      'Sprawdzona w Windows 10 i na telefonach z Androidem. Na iPhonie, macOS i Linuksie nikt nie przeszedł jeszcze całej gry.',
    warning: 'Windows ostrzega przed plikiem?',
  },
  end: {
    wish: 'Wesołych Świąt!',
    licence: 'Gra jest darmowa i otwarta: kod ma licencję MIT.',
    problems: 'Zgłoś problem',
    alt: 'Sanie Mikołaja przelatują obok księżyca',
  },
  manual: {
    title: 'Instrukcja',
    lead: 'Wszystko, co musi wiedzieć gospodarz, bez zdradzania zagadek.',
    print: 'Wydrukuj instrukcję',
    contents: 'Spis treści',
    need: {
      heading: 'Co jest potrzebne',
      items: [
        [
          'Komputer',
          'W 64-bitowym Windows niczego nie trzeba instalować. W macOS i Linuksie potrzebny jest <a href="https://nodejs.org">Node.js</a> 22.12 lub nowszy.',
        ],
        ['Telewizor lub duży monitor', 'Najlepiej podłączony do komputera kablem HDMI.'],
        ['2–6 graczy z telefonami', 'Wystarczy dowolny telefon z przeglądarką. Bez aplikacji.'],
        [
          'Jedna sieć Wi‑Fi',
          'Dla komputera i wszystkich telefonów, ale nie sieć dla gości. Internet jest potrzebny tylko do pobrania gry.',
        ],
      ],
    },
    start: {
      heading: 'Uruchom grę',
      windows: [
        'Pobierz plik dla Windows i kliknij go prawym przyciskiem.',
        'Wybierz <b>Wyodrębnij wszystkie</b>. Z wnętrza pliku ZIP gra nie ruszy.',
        'W nowym folderze kliknij dwa razy <b>PLAY.cmd</b>. Otworzy się czarne okno, a potem przeglądarka z grą.',
        'Jeśli Windows zapyta o sieć, zezwól na <b>sieci prywatne</b>. Bez tego telefony się nie połączą.',
        'Czarnego okna nie zamykaj, dopóki gracie. Zamknięcie go kończy grę.',
      ],
      other:
        'W macOS i Linuksie rozpakuj plik, otwórz terminal w jego folderze i wpisz <code>sh play.sh</code>.',
      keysHeading: 'Klawisze na komputerze',
      keys: [
        ['F11', 'Włącza i wyłącza pełny ekran'],
        ['L', 'Polski albo angielski'],
        ['M', 'Włącza i wyłącza muzykę; inne dźwięki zostają'],
      ],
      sound: 'Dźwięk włącza się po pierwszym kliknięciu lub naciśnięciu klawisza.',
    },
    join: {
      heading: 'Dołączcie telefonami',
      alt: 'Poczekalnia na telewizorze: kod QR, adres, cztery litery i elfy, które już dołączyły',
      steps: [
        'Zeskanuj kod QR z telewizora. Możesz też wpisać adres, który stoi obok niego, a potem cztery litery.',
        'Język zmieniasz przyciskiem na górze strony. Każdy ekran ma własny, więc jedna rodzina może grać w dwóch.',
        'Wpisz imię i naciśnij <b>Dołącz</b>.',
        'Wybierz elfa i naciśnij <b>Gotowe</b>.',
        'Kto dołączył pierwszy, jest gospodarzem: wybiera poziom trudności i naciska <b>Start</b>. Potem nikt nowy nie dołączy, dopóki gra się nie skończy.',
      ],
    },
    elves: {
      heading: 'Wybierz elfa',
      text: 'Każdy elf umie coś, czego nie umieją inni. Gdy graczy jest mniej niż sześciu, nic nie przepada: umiejętności elfa, którego nikt nie wybrał, może użyć każdy.',
    },
    play: {
      heading: 'Grajcie',
      phones: [
        [
          'pad',
          'Pad',
          'Jedno naciśnięcie strzałki to jeden krok; przytrzymaj, żeby iść dalej. <b>Akcja</b> używa tego, co stoi obok elfa: przesuwa, otwiera, podnosi, kładzie.',
        ],
        ['closeup', 'Lupa', 'Pokazuje rzeczy z bliska, tylko na twoim telefonie. Powiedz innym, co widzisz!'],
        [
          'notforyou',
          'Nie dla ciebie',
          'Tu potrzebny jest inny elf. Telefon mówi który, chyba że gracie na trudnym.',
        ],
        ['keypad', 'Klawiatura', 'Wpisz kod, który znaleźliście razem. Zły kod niczego nie psuje.'],
      ],
      done: 'Pokój jest ukończony, gdy elf wyjdzie przez otwarte drzwi. Potem gospodarz prowadzi wszystkich do następnego.',
      mapAlt: 'Mapa fabryki między dwoma pokojami',
    },
    levels: {
      heading: 'Wybierzcie poziom',
      items: [
        ['Łatwy', 'Na pierwszą grę i dla rodzin z dziećmi. Krótsze kody, jaśniejsze wskazówki.'],
        ['Normalny', 'Dla graczy, którzy znają sterowanie i lubią pogłówkować.'],
        ['Trudny', 'Dłuższe kody i fałszywe tropy, a telefon nie mówi, który elf może pomóc.'],
      ],
      note: 'Kody są inne w każdej grze, więc można zagrać jeszcze raz.',
    },
    breaks: {
      heading: 'Zróbcie przerwę',
      text: [
        'Gra zapisuje się sama po każdym ukończonym pokoju, a telewizor o tym mówi. Wtedy można wszystko wyłączyć.',
        'Następnym razem uruchomcie grę tak samo i dołączcie. Gospodarz wybiera <b>Gramy dalej</b>. Mogą grać inne osoby i inne elfy. Pokój przerwany w połowie zaczyna się od początku.',
        'Zapisana gra jest jedna i leży w folderze <code>game/saves</code>. Po pobraniu nowej wersji skopiuj do niej ten folder, żeby grać dalej.',
      ],
    },
    host: {
      heading: 'Porady dla gospodarza',
      items: [
        'Wypróbuj grę, zanim przyjdą goście: połącz dwa telefony i przejdź pierwszy pokój.',
        'Podłącz laptopa do ładowarki, wyłącz usypianie i nie zamykaj klapy.',
        'Niech dzieci same czytają na głos swoje telefony.',
        'Utknęliście? Niech każdy jeszcze raz obejrzy wszystko przez Lupę i porównajcie, co kto widzi.',
      ],
    },
    help: {
      heading: 'Gdy coś nie działa',
      connect: {
        heading: 'Telefon nie otwiera strony',
        steps: [
          'Połącz telefon z <b>tym samym Wi‑Fi</b> co komputer: nie z siecią dla gości i nie przez dane komórkowe. Na obu wyłącz VPN.',
          'Ktoś kliknął „Anuluj”, gdy Windows pytał o sieć? Otwórz <i>Zapora Windows Defender → Zezwalaj aplikacji</i> i zezwól Node.js na sieci <b>prywatne</b>.',
          'Windows może uważać wasze Wi‑Fi za sieć publiczną. W ustawieniach zmień ją na <b>prywatną</b>.',
          'W czarnym oknie może być kilka adresów przy „Phones”. Wpisuj w telefonie kolejne.',
        ],
      },
      others: [
        [
          'Windows ostrzega przed plikiem',
          'Gra jest darmowa i nie ma płatnego podpisu. Jeśli plik pochodzi z tej strony, wybierz <b>Więcej informacji</b> i <b>Uruchom mimo to</b> albo <b>Uruchom</b>.',
          'windows-warning',
        ],
        ['„Port 3000 is busy”', 'Gra pewnie już działa. Zamknij drugie czarne okno.'],
        [
          'Telefon się zablokował albo stracił połączenie',
          'Odblokuj go albo otwórz ten sam adres w tej samej przeglądarce. Twój elf czeka. Przed startem czeka tylko minutę; potem dołącz jeszcze raz.',
        ],
        [
          'Dwoje graczy ma jednego elfa',
          'Dwie strony w jednej przeglądarce mają wspólne miejsce, które przejmuje nowsza. Każdy potrzebuje własnego telefonu.',
        ],
        [
          'Telewizor milczy',
          'Kliknij raz w stronę albo naciśnij klawisz i sprawdź, czy komputer wysyła dźwięk do telewizora.',
        ],
        [
          'Obraz się zacina',
          'Zamknij inne programy albo otwórz na komputerze <code>http://localhost:3000/tv/?picture=720</code>.',
        ],
        [
          'Obraz jest ucięty na brzegach',
          'W ustawieniach telewizora wybierz rozmiar obrazu 1:1, nazywany też „Just Scan” lub „Dopasuj do ekranu”.',
        ],
        [
          'Nie mam kabla HDMI',
          'Niektóre telewizory otworzą grę we własnej przeglądarce. Wpisz adres telefonów, ale z końcówką <code>/tv/</code> zamiast <code>/phone/</code>. Obraz jest gorszy niż przez kabel.',
        ],
        [
          'Nic nie pomaga',
          'Zamknij czarne okno i uruchom grę jeszcze raz; ukończone pokoje są zapisane. Jeśli to nie wystarczy, <a href="{issues}">napisz do nas</a>, co widać w czarnym oknie.',
        ],
      ],
    },
  },
};
