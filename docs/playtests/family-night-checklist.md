# Checklist for the dress rehearsal

For the Christmas laptop (Dell XPS, integrated Intel graphics), the real 4K TV and real phones. Best on **December 23**, so that there is a day left to repair something.
It is the "test on the TV" of S-12 (spec [033](../specs/033-family-start.md)). No spoilers.

Every point says what to do, what should happen, and what to do if it does not. Tick what is right; write everything else into a new playtest file (`/playtest 033`).

## 1. Before, with internet

- [ ] **Node**
  - Do: open a terminal and type `node --version`.
  - Expected: `v22.12` or newer.
  - If not: install the LTS version from https://nodejs.org and open a new terminal.
- [ ] **The game**
  - Do: get the repository onto the laptop, open a terminal in its folder and type `npm install`.
  - Expected: it ends without `npm error`.
  - If not: check the internet and type it again.
- [ ] **The first start**
  - Do: double-click `family-night.cmd`.
  - Expected: a black window with the addresses and the room code, and then the browser with the lobby by itself.
  - If not: read the last lines of the black window. If Windows says that it protected the computer (possible once after a download as a ZIP), choose "More info" and "Run anyway". If only the browser is missing, open `http://localhost:3000/tv/` by hand.
- [ ] **The firewall**
  - Do: when Windows asks about Node.js at the first start, allow private networks.
  - Expected: a phone opens the page (part 4).
  - If not: allow Node.js in _Windows Defender Firewall → Allow an app_, and check that the home Wi‑Fi is a private network in the settings of Windows.

## 2. The laptop at the TV

- [ ] **Without internet**
  - Do: end the game with Ctrl+C. Unplug the internet from the router, but leave the Wi‑Fi on. Start the game again.
  - Expected: it starts and opens as before, with the same letters.
  - If not: write down the last lines of the black window, and start the game with internet on Christmas Eve.
- [ ] **The address in the QR code**
  - Do: compare the address on the TV with the lines "Phones" in the black window.
  - Expected: it is the address of the home Wi‑Fi, usually `192.168.…`.
  - If not: turn off the VPN and start again. When a virtual adapter wins, turn it off in the network connections of Windows. Or set the right address for every later double click: type `setx LAN_IP 192.168.1.20` (with your address) in a terminal, close the black window and double-click the file again. The router may give the laptop another address later: then the black window warns about `LAN_IP`, and you have to type the command again with the new one.
- [ ] **Full screen**
  - Do: press F11 in the browser three times.
  - Expected: in full screen the line about F11 at the bottom left of the lobby disappears within a second; without full screen it is back.
  - If not: when only the line stays, play on, it is never shown in the rooms. When F11 does nothing, try Fn+F11 or the menu of the browser. Write down which browser it is.
- [ ] **The edges**
  - Do: look at the four edges of the lobby on the TV.
  - Expected: nothing is cut off, and the lines at the top and at the bottom are whole.
  - If not: turn off the zoom (overscan) in the picture settings of the TV: "Just Scan", "1:1" or "Fit to screen".
- [ ] **The graphics card**
  - Do: open `chrome://gpu` (in Edge `edge://gpu`) in the same browser.
  - Expected: "WebGL" says "Hardware accelerated".
  - If not: turn on graphics acceleration in the settings of the browser, start it again, and update the graphics driver.
- [ ] **Smoothness**
  - Do: with the charger connected play the first room, and look at the walking elves and at the map after it.
  - Expected: the elves slide without jerks.
  - If not: close other programs, then open `http://localhost:3000/tv/?picture=720`. If that helps, save this address as a bookmark. The file always opens the page without it, so on Christmas Eve open the bookmark in that tab.
- [ ] **From the sofa**
  - Do: read the room code, the names and the sentences on the TV from the farthest seat.
  - Expected: everybody can read them.
  - If not: move the seats closer, and write down which text it was (for S-28).

## 3. The screen stays on

- [ ] **Longer than the sleep time**
  - Do: look up when Windows turns the screen off (_Settings → System → Power_). Leave the game in full screen and do not touch the laptop for a few minutes longer than that.
  - Expected: the picture stays on the TV.
  - If not: check the charger, and set the screen and sleep of a plugged in laptop to "Never".
- [ ] **The lid**
  - Do: choose a place where the laptop can stand with its lid open.
  - Expected: nobody has to close it. A closed laptop goes to sleep, and the game cannot prevent it.
  - If not: set "closing the lid" to "Do nothing" (plugged in) in the power options of Windows, and try it with the game.

## 4. The phones

- [ ] **Android**
  - Do: scan the QR code with the camera, join and choose an elf.
  - Expected: the name is on the TV at once.
  - If not: check that the phone is on the same Wi‑Fi and not on the guest network, turn off its VPN and mobile data, or type the address.
- [ ] **iPhone, if there is one**
  - Do: the same in Safari.
  - Expected: the same.
  - If not: as for Android.
- [ ] **Lock and return**
  - Do: lock a phone in a room for a minute, then unlock it.
  - Expected: its elf naps on the TV, and then comes back by itself.
  - If not: reload the page, or open the address again in the same browser.

## 5. A break

- [ ] **Restart after the first room**
  - Do: finish the first room, restart the laptop, start the game and join. The host chooses "Gramy dalej".
  - Expected: the lobby names the second room, and it opens after Start.
  - If not: read what the black window says about the saved game.

## 6. Somebody else

- [ ] **Only with the instructions**
  - Do: give the printed [instructions](../../content/family-guide/pl.md) to a person who has not started the game before, and say nothing.
  - Expected: the lobby is on the TV in full screen, and one phone has joined.
  - If not: write down the sentence at which they stopped. It has to be changed.

## 7. At the end

- [ ] **Forget the rehearsal**
  - Do: end the game with Ctrl+C and delete the file `saves/game.json`. Do not open it: the codes of the rooms can be worked out from it.
  - Expected: after the next start there is no choice of "Gramy dalej", and the adventure begins at the first room.
  - If not: the host chooses "Od początku".
- [ ] **Ready for Christmas Eve**
  - Do: put the charger, the HDMI cable and the printed instructions next to the laptop, and let Windows install its updates.
  - Expected: nothing has to be downloaded on Christmas Eve.
  - If not: start the laptop an hour earlier.

## What else waits for the TV

The stories with the status `Playtest` in the [backlog](../backlog/BACKLOG.md) have criteria marked "playtest" in their specs. These matter most on this laptop and TV:

- [013](../specs/013-light-picture.md) (S-47): the light picture,
- [025](../specs/025-own-fonts.md) (S-49): the fonts,
- [027](../specs/027-graphics-and-hud.md) (S-11): the graphics.
