export default {
  lang: 'en',
  title: 'Locked in the Workshop',
  description:
    'A free Christmas escape room for your TV and your phones. 2–6 players, ten rooms, in English and Polish. No app and no account.',
  otherLanguage: 'Po polsku',
  nav: { home: 'The game', manual: 'Manual', download: 'Download', code: 'Code on GitHub' },
  hero: {
    heading: 'Locked in the Workshop',
    lead: 'A Christmas escape room for the whole family. The TV shows the room, and every phone shows something the others cannot see. You will have to talk.',
    facts: '2–6 players. Ten rooms. Free, with no app and no account.',
    download: 'Download the game',
    manual: 'Read the manual',
    tryIt:
      'Try it here: four digits open the safe. Tap the things in the room, and change elves on the phone.',
    roomAlt:
      'The Packing Room: a board with runes, a big present, a crate next to a shaft, a table with a note, and a safe',
  },
  toy: {
    whose: 'Whose phone is it?',
    connected: 'Connected',
    digit: 'digit {n} of 4',
    only: 'Only {elf} can help',
    things: {
      runes: 'Wall with runes',
      present: 'Large present',
      shaft: 'Ventilation shaft',
      table: 'Table with a note',
      safe: 'Safe',
    },
    seen: {
      table: ['To do today', 'The safe code starts with:'],
      runes: ['Elf runes', '“Whoever reads this knows the second digit of the code”'],
      present: ['UV Torch', 'Something on the bow glows under the lamp'],
      shaft: ['In the shaft', 'A rolled-up note lies in the dust'],
    },
    unseen: {
      runes: ['Strange signs', 'They make no sense to you.'],
      present: ['Large present', 'There is something on the bow, but you cannot see it.'],
      shaft: ['Too narrow', 'Your head fits, the rest does not.'],
    },
    safe: ['Safe', 'Type 4 digits and press OK.'],
    clear: 'Clear',
    wrong: 'Nothing happens. Look around once more.',
    open: [
      'Click! The safe is open.',
      'Now imagine that every elf is another person on the sofa, and nobody can look at your phone. That is the game.',
    ],
    again: 'Hide the digits again',
  },
  elves: {
    strongman: ['Red', 'Strongman', 'Moves heavy crates'],
    handyman: ['Orange', 'Handyman', 'Repairs broken mechanisms'],
    tiny: ['Yellow', 'Tiny', 'Crawls into ventilation shafts'],
    uvTorch: ['Green', 'UV Torch', 'Sees hidden marks'],
    runeReader: ['Blue', 'Rune Reader', 'Reads old elf runes'],
    keenEar: ['Purple', 'Keen Ear', 'Hears what ticks inside'],
  },
  film: {
    heading: 'One room, many secrets',
    text: 'Emma pushes the crate away. Under it is a shaft that only little Mia fits into, so only Mia’s phone shows the digit. Emma sees that she is too big, and has to ask.',
    alt: 'The TV and two phones during a game',
  },
  rooms: {
    heading: 'Ten rooms, from the ground floor to the attic',
    text: 'Every room has its own kind of puzzle. Here are six of them; the others are a surprise.',
    names: {
      'parcel-warehouse': 'Parcel Warehouse',
      'reindeer-stable': 'Reindeer Stable',
      'boiler-room': 'Boiler Room',
      'toy-workshop': 'Toy Workshop',
      'gingerbread-kitchen': 'Gingerbread Kitchen',
      'santas-bedroom': 'Santa’s Bedroom',
    },
  },
  good: {
    heading: 'Made for an evening at home',
    points: [
      ['Nobody can lose', 'A mistake costs a few seconds at most, and the clock only counts up.'],
      ['Children play too', 'Three levels. On Easy the codes are short and the clues are clear.'],
      [
        'A break for dinner',
        'The game saves itself after every room. Play on tomorrow, even with other people.',
      ],
      ['It stays at home', 'The game runs on your computer and talks only to the phones on your Wi‑Fi.'],
    ],
  },
  download: {
    heading: 'Play tonight',
    need: 'You need a computer, a TV or a big monitor connected to it, and a phone for every player, all on the same Wi‑Fi.',
    windows: {
      name: 'Windows',
      button: 'Download for Windows',
      size: '34 MB, 64-bit. Nothing has to be installed.',
      steps: [
        'Right-click the file and choose <b>Extract All</b>.',
        'Double-click <b>PLAY.cmd</b> in the new folder.',
        'Allow <b>private networks</b> if Windows asks.',
        'Scan the QR code on the TV with every phone.',
      ],
    },
    other: {
      name: 'macOS and Linux',
      button: 'Download for macOS and Linux',
      size: 'Under 1 MB. Needs Node.js 22.12 or newer.',
      steps: [
        'Install <a href="https://nodejs.org">Node.js</a>.',
        'Unpack the file and open a terminal in its folder.',
        'Type <code>sh play.sh</code>.',
        'Scan the QR code on the TV with every phone.',
      ],
    },
    tested:
      'Tested on Windows 10 with Android phones. Nobody has played a whole game on an iPhone, macOS or Linux yet.',
    warning: 'Windows warns you about the file?',
  },
  end: {
    wish: 'Merry Christmas!',
    licence: 'Free and open: the code has the MIT License.',
    problems: 'Report a problem',
    alt: 'Santa’s sleigh flies past the moon',
  },
  manual: {
    title: 'Manual',
    lead: 'Everything the host needs to know, without spoilers.',
    print: 'Print the manual',
    contents: 'Contents',
    need: {
      heading: 'What you need',
      items: [
        [
          'A computer',
          'With 64-bit Windows nothing has to be installed. macOS and Linux need <a href="https://nodejs.org">Node.js</a> 22.12 or newer.',
        ],
        ['A TV or a big monitor', 'Best connected to the computer with an HDMI cable.'],
        ['2–6 players with phones', 'Any phone with a browser. No app.'],
        [
          'One Wi‑Fi network',
          'For the computer and all phones, not the guest network. The internet is needed only for the download.',
        ],
      ],
    },
    start: {
      heading: 'Start the game',
      windows: [
        'Download the file for Windows and right-click it.',
        'Choose <b>Extract All</b>. The game does not start from inside the ZIP.',
        'Double-click <b>PLAY.cmd</b> in the new folder. A black window opens, and then a browser with the game.',
        'If Windows asks about the network, allow <b>private networks</b>. Without it the phones cannot connect.',
        'Leave the black window open as long as you play. To end the game, close it.',
      ],
      other:
        'On macOS and Linux unpack the file, open a terminal in its folder and type <code>sh play.sh</code>.',
      keysHeading: 'Keys on the computer',
      keys: [
        ['F11', 'Full screen on and off'],
        ['L', 'English or Polish'],
        ['M', 'Music on and off; the other sounds stay'],
      ],
      sound: 'The sound starts after the first click or key.',
    },
    join: {
      heading: 'Join with the phones',
      alt: 'The lobby on the TV: the QR code, the address, the four letters, and the elves who have joined',
      steps: [
        'Scan the QR code on the TV. You can also type the address next to it, and then the four letters.',
        'The page opens in Polish: tap <b>English</b> at the top. Every screen has its own language, so one family can play in two.',
        'Type your name and press <b>Join</b>.',
        'Choose an elf and press <b>Ready</b>.',
        'Whoever joined first is the host: they choose the difficulty and press <b>Start</b>. After that nobody new can join until the game ends.',
      ],
    },
    elves: {
      heading: 'Choose your elf',
      text: 'Every elf can do something the others cannot. With fewer than six players nothing is lost: everybody can use the skill of an elf nobody has chosen.',
    },
    play: {
      heading: 'Play',
      phones: [
        [
          'pad',
          'The pad',
          'One press of an arrow is one step; hold it to keep walking. <b>Action</b> uses what stands next to your elf: moves, opens, picks up, puts down.',
        ],
        [
          'closeup',
          'The Magnifier',
          'Shows things from close up, only on your phone. Tell the others what you see!',
        ],
        ['notforyou', 'Not for you', 'Here another elf is needed. The phone says which one, except on Hard.'],
        ['keypad', 'The keypad', 'Type the code you have found together. A wrong code breaks nothing.'],
      ],
      done: 'A room is finished when an elf goes out through the open door. The host then leads everybody to the next one.',
      mapAlt: 'The map of the factory between two rooms',
    },
    levels: {
      heading: 'Choose the difficulty',
      items: [
        ['Easy', 'For the first game and for families with children. Shorter codes, clearer clues.'],
        ['Normal', 'For players who know the controls and like to think.'],
        ['Hard', 'Longer codes and false trails, and the phone does not say which elf can help.'],
      ],
      note: 'The codes are different in every game, so you can play again.',
    },
    breaks: {
      heading: 'Take a break',
      text: [
        'The game saves itself after every finished room, and the TV says so. Then you can switch everything off.',
        'Next time start the game in the same way and join. The host chooses <b>Play on</b>. Other people and other elves are fine. A room that was left halfway starts again from its beginning.',
        'There is one saved game, in the folder <code>game/saves</code>. If you download a new version, copy this folder into it to play on.',
      ],
    },
    host: {
      heading: 'Tips for the host',
      items: [
        'Try it before the guests come: connect two phones and finish the first room.',
        'Plug the laptop into its charger, turn off its sleep and do not close the lid.',
        'Let children read their own phones aloud.',
        'Stuck? Let everybody look at everything with the Magnifier once more, and compare what each of you sees.',
      ],
    },
    help: {
      heading: 'When something does not work',
      connect: {
        heading: 'A phone cannot open the page',
        steps: [
          'Put the phone on the <b>same Wi‑Fi</b> as the computer: not the guest network and not mobile data. Turn off a VPN on both.',
          'Did somebody click “Cancel” when Windows asked about the network? Open <i>Windows Defender Firewall → Allow an app</i> and allow Node.js on <b>private</b> networks.',
          'Windows may treat your Wi‑Fi as public. In its settings change the network to <b>Private</b>.',
          'The black window may show several addresses next to “Phones”. Try the others on the phone, one after another.',
        ],
      },
      others: [
        [
          'Windows warns me about the file',
          'The game is free and has no paid signature. If you downloaded it from this page, choose <b>More info</b> and <b>Run anyway</b>, or <b>Run</b>.',
          'windows-warning',
        ],
        ['“Port 3000 is busy”', 'The game is probably already running. Close the other black window.'],
        [
          'A phone was locked or lost the connection',
          'Unlock it, or open the same address in the same browser. Your elf is waiting. Before Start it waits only a minute; then join again.',
        ],
        [
          'Two players share one elf',
          'Two pages in one browser share one seat, and the newer one takes it over. Everybody needs their own phone.',
        ],
        [
          'The TV is silent',
          'Click the page once or press a key, and check that the computer sends the sound to the TV.',
        ],
        [
          'The picture stutters',
          'Close other programs, or open <code>http://localhost:3000/tv/?picture=720</code> on the computer.',
        ],
        [
          'The edges of the picture are cut off',
          'In the settings of the TV choose the picture size 1:1, also called “Just Scan” or “Fit to screen”.',
        ],
        [
          'I have no HDMI cable',
          'Some TVs can open the game in their own browser. Type the address of the phones, but with <code>/tv/</code> at the end instead of <code>/phone/</code>. The picture is worse than with a cable.',
        ],
        [
          'Nothing helps',
          'Close the black window and start the game again; finished rooms are saved. If that is not enough, <a href="{issues}">write to us</a> what the black window says.',
        ],
      ],
    },
  },
};
