<div align="center">

# 🎄 Locked in the Workshop

**A cooperative Christmas escape room for your TV and your phones.**

2–6 players · 10 rooms · Polish and English · no accounts, no app to install, no internet needed while you play

[**⬇ Download**](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest) · [**🌍 Website**](https://bartoszclapinski.github.io/locked-in-the-workshop/) · [**📖 Manual**](docs/manual/en.md) · [**🇵🇱 Po polsku**](README.pl.md)

![Two players work together: one moves a crate, the other reads a digit that only their phone shows](docs/images/gameplay.gif)

</div>

It is the night before Christmas and the elves are locked in Santa's factory. The TV shows the room.
Your phone is the gamepad, and it also shows things that **nobody else can see**: a digit behind a crate, a note in
old runes, a mark that glows only under a UV lamp. Nobody can get out alone, so talk to each other!

## What is in the game

- **Ten rooms on four floors**, from the Packing Room up to Santa's Bedroom, and an ending worth waiting for.
- **Six elves, six skills.** One moves heavy crates, one reads runes, one crawls into ventilation shafts…
- **Three difficulty levels**, and new codes in every game.
- **Nobody can lose.** A mistake costs a few seconds at most, and the clock only counts up.
- **Breaks are fine.** The game saves itself after every room.
- **Everything stays at home.** The game runs on your computer and talks only to the phones on your Wi‑Fi.

|                                                            |                                                                  |                                                         |
| :--------------------------------------------------------: | :--------------------------------------------------------------: | :-----------------------------------------------------: |
| ![Parcel Warehouse](docs/images/room-parcel-warehouse.jpg) |     ![Reindeer Stable](docs/images/room-reindeer-stable.jpg)     |    ![Boiler Room](docs/images/room-boiler-room.jpg)     |
|                      Parcel Warehouse                      |                         Reindeer Stable                          |                       Boiler Room                       |
|     ![Toy Workshop](docs/images/room-toy-workshop.jpg)     | ![Gingerbread Kitchen](docs/images/room-gingerbread-kitchen.jpg) | ![Santa's Bedroom](docs/images/room-santas-bedroom.jpg) |
|                        Toy Workshop                        |                       Gingerbread Kitchen                        |                     Santa's Bedroom                     |

## Play in 5 minutes

**You need:** a computer, a TV or a big monitor connected to it, and one phone for every player. All on the same Wi‑Fi.

### Windows

1. Download **`locked-in-the-workshop-…-windows.zip`** from the [latest release](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest).
2. Right-click the file → **Extract All**. The game does not start from inside the ZIP.
3. Double-click **`PLAY.cmd`**. If Windows warns you about a downloaded file, see [the manual](docs/manual/en.md#windows-warns-me).
4. If Windows asks about the network, allow **private networks**. Otherwise the phones cannot connect.
5. The game opens in the browser. Press **F11** for full screen and **L** for English.

Nothing is installed. To remove the game, delete its folder.

### macOS and Linux

1. Install [Node.js](https://nodejs.org) 22.12 or newer.
2. Download **`locked-in-the-workshop-…-mac-linux.zip`** from the [latest release](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest) and unpack it.
3. Open a terminal in the unpacked folder and type `sh play.sh`.

### Join with the phones

![The lobby on the TV, with the QR code and the elves who have joined](docs/images/lobby-en.jpg)

Scan the QR code with the camera, tap **English**, type a name, choose an elf and press **Ready**.
The player who joined first presses **Start**.

![Four phone screens: the pad, a private close-up, a hint who can help, and the keypad of the safe](docs/images/phones-en.png)

The arrows walk, **Action** uses what stands next to your elf, and the **Magnifier** shows it from close up, only to you.

**Something does not work?** The [manual](docs/manual/en.md) has the rules, tips and [solutions to common problems](docs/manual/en.md#when-something-does-not-work).

## Tested on

Windows 10 and Android phones. iPhones, macOS and Linux should work, because the game is a web page, but nobody has played a
whole game on them yet. If you do, please [tell us how it went](https://github.com/bartoszclapinski/locked-in-the-workshop/issues).

## For developers

TypeScript, [Phaser 4](https://phaser.io) on the TV, plain DOM on the phones, and a small Node.js server with WebSockets that
holds the whole game. All rules are pure functions, and the rooms are JSON files.

```bash
npm install
npm run dev      # development with hot reload
npm run check    # lint, types and unit tests
npm run start    # the real game
```

[Development guide](docs/DEVELOPMENT.md) · [Architecture](docs/architecture/ARCHITECTURE.md) · [Protocol](docs/architecture/PROTOCOL.md) · [How a room file works](content/rooms/README.md)

The game was built with [Claude Code](https://claude.com/claude-code) in small steps: a specification, a plan, tests, code and a review
for every story. All these documents are in [`docs/`](docs/), as they were written. ⚠️ They are full of spoilers.

## License

The code is under the [MIT License](LICENSE). The fonts Fredoka and Rubik are under the [SIL Open Font License](assets/fonts/).

<div align="center">

![Santa flies past the moon and over the roofs](docs/images/sleigh.gif)

**Merry Christmas!**

</div>
