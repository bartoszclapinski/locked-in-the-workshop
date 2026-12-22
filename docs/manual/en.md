# Locked in the Workshop – manual

[Po polsku](pl.md) · [Back to the README](../../README.md)

No spoilers here: the manual gives no solutions away.

- [What you need](#what-you-need)
- [Starting the game](#starting-the-game)
- [Joining](#joining)
- [The elves](#the-elves)
- [Playing](#playing)
- [Difficulty](#difficulty)
- [Breaks and saving](#breaks-and-saving)
- [Tips for the host](#tips-for-the-host)
- [When something does not work](#when-something-does-not-work)

## What you need

- **2–6 players**, each with a phone that has a browser. No app is needed.
- **A computer.** With Windows (64-bit) nothing has to be installed. macOS and Linux need [Node.js](https://nodejs.org) 22.12 or newer.
- **A TV or a big monitor**, best connected to the computer with an HDMI cable.
- **One Wi‑Fi network** for the computer and all phones, not the guest network. The internet is needed only to download the game.

## Starting the game

**Windows**

1. Download the file for Windows from the [latest release](https://github.com/bartoszclapinski/locked-in-the-workshop/releases/latest).
2. Right-click it, choose **Extract All** and open the new folder.
3. Double-click **PLAY.cmd**. A black window opens, and a moment later a browser with the game. Leave the black window open as long as you play.
4. When Windows asks about the network, allow **private networks**.

**macOS and Linux:** unpack the file, open a terminal in its folder and type `sh play.sh`.

**On the TV:**

| Key     | What it does                            |
| ------- | --------------------------------------- |
| **F11** | full screen on and off                  |
| **L**   | Polish or English                       |
| **M**   | music on and off; the other sounds stay |

The sound starts after the first click or key. To end the game, close the black window.

## Joining

![The lobby on the TV](../images/lobby-en.jpg)

1. Connect the phone to the same Wi‑Fi and scan the QR code. You can also type the address next to it, and then the four letters.
2. The page opens in Polish: tap **English** at the top. Every screen has its own language, so one family can play in two.
3. Type a name and press **Join**. Choose an elf, then press **Ready**.
4. The one who joined first is the **host**. The host chooses the difficulty and presses **Start** when everybody is ready.

After Start nobody new can join until the game ends.

## The elves

| Elf                   | What only this elf can do      |
| --------------------- | ------------------------------ |
| 🔴 Red – Strongman    | Moves heavy crates             |
| 🟠 Orange – Handyman  | Repairs broken mechanisms      |
| 🟡 Yellow – Tiny      | Crawls into ventilation shafts |
| 🟢 Green – UV Torch   | Sees hidden marks              |
| 🔵 Blue – Rune Reader | Reads old elf runes            |
| 🟣 Purple – Keen Ear  | Hears what ticks inside        |

With fewer than six players nothing is lost: everybody can use a skill whose elf nobody has chosen.

## Playing

![The phone: the pad, a close-up only for you, a hint who can help, and the keypad](../images/phones-en.png)

- **Arrows** – one press is one step. Hold an arrow to keep walking. Elves cannot walk through each other.
- **Action** – uses what stands next to your elf: moves, opens, picks up, puts down.
- **Magnifier** – shows it from close up, **only on your phone**. Tell the others what you see!
- **A room is finished** when an elf goes out through the open door. Then the host leads everybody to the next one.
- **You cannot lose.** A mistake costs a few seconds at most, and the clock only counts up.

![The map of the factory between two rooms](../images/map-en.jpg)

## Difficulty

| Level      | For whom                                                                   |
| ---------- | -------------------------------------------------------------------------- |
| **Easy**   | the first game and families with children: shorter codes and clearer clues |
| **Normal** | players who already know the controls and like to think                    |
| **Hard**   | longer codes, false trails, and the phone does not say which elf can help  |

The codes are different in every game, so you can play again.

## Breaks and saving

The game saves itself after every finished room, and the TV says so. Then you can close everything. Next time start the game in the
same way and join; the host chooses **Play on**. Other people and other elves are fine. A room that was left halfway starts again from its beginning.

There is one saved game. It is in the folder of the game, in `game/saves`. A new version of the game goes into a new folder; copy `game/saves` to it if you want to play on.

## Tips for the host

- Try it before the guests come: start the game, connect two phones and finish the first room.
- Plug the laptop into its charger and turn off its sleep. Do not close the lid.
- Read notes aloud, and let children read their own phones. Every elf is needed at some point.
- Stuck? Let everybody walk around once more and use the Magnifier on everything. Compare what each of you sees.

## When something does not work

### Windows warns me

The game is free and has no paid signature, so Windows may show "Windows protected your PC" or ask whether to run a downloaded file.
If you downloaded it from the page above, choose **More info** → **Run anyway**, or **Run**.

### A phone cannot open the page

1. Is the phone on the **same Wi‑Fi** as the computer? Not the guest network, and not mobile data. Turn off a VPN on both.
2. Was the network question of Windows answered with "Cancel"? Open _Windows Defender Firewall → Allow an app_ and allow Node.js on **private** networks.
3. Windows may treat your Wi‑Fi as public: _Settings → Network & internet → Wi‑Fi → your network → Private_.
4. The black window may show several addresses under "Phones". Type the others into the phone, one after another. When one of them works, use it on every phone.

### The rest

- **"Port 3000 is busy."** The game is probably already running. Close the other black window.
- **A phone was locked or lost the connection.** Unlock it, or open the same address in the same browser. Your elf is waiting. Before Start it waits only a minute; then join again.
- **Two players on one phone or browser** share one seat, and the newer page takes it over. Everybody needs their own phone.
- **The TV is silent.** Click the page once or press a key, and check that the computer sends the sound to the TV.
- **The picture stutters.** Close other programs, or open `http://localhost:3000/tv/?picture=720` on the computer.
- **The edges are cut off.** Choose the picture size 1:1 ("Just Scan", "Fit to screen") in the settings of the TV.
- **No HDMI cable?** Some TVs can open the page in their own browser: type the address of the phones, but with `/tv/` at the end instead of `/phone/`. The picture is worse than with a cable.
- **Nothing helps.** Close the black window and start the game again. Finished rooms are saved. Still no luck? [Write to us](https://github.com/bartoszclapinski/locked-in-the-workshop/issues) what the black window says.
