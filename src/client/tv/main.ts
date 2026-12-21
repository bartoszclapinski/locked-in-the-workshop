import * as Phaser from 'phaser';
import { createConnection } from '../common/connection';
import { createLanguageSetting } from '../common/languageSetting';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { EndingScene } from './EndingScene';
import { FactoryScene } from './FactoryScene';
import { LobbyScene } from './LobbyScene';
import { RoomScene } from './RoomScene';
import { nextEnd } from './feedings';
import { loadOwnFonts, useDeviceFont } from './fonts';
import { watchFullScreen } from './fullScreen';
import { isLanguageKey } from './languageKey';
import { renderMirror } from './mirror';
import { pictureLimit, pictureSize, settledSize, type Size } from './pictureSize';
import { tvScreen } from './roomView';
import { strings } from './strings';
import { applyMessage, applyStatus, initialTvModel, withoutOldFeedings } from './tvModel';
import { keepScreenOn } from './wakeLock';

const mirror = document.createElement('div');
mirror.className = 'mirror';
mirror.ariaLive = 'polite';
document.body.append(mirror);

let model = initialTvModel;
const language = createLanguageSetting('tv', () => localStorage);
let view = tvScreen(model, language.current);

function refresh(): void {
  view = tvScreen(model, language.current);
  renderMirror(mirror, view);
  document.documentElement.lang = view.language;
  document.title = strings[view.language].title;
}

let feedingTimer: number | undefined;

/** Waits for the end of the first sentence about a feeding; every sentence has its own, which does not move. */
function waitForFeedings(): void {
  window.clearTimeout(feedingTimer);
  const end = nextEnd(model.feedings);
  if (end === null) return;
  feedingTimer = window.setTimeout(() => {
    model = withoutOldFeedings(model, performance.now());
    refresh();
    waitForFeedings();
  }, end - performance.now());
}

/** The timer of the mirror follows the canvas; the rest of the mirror is made again only by `refresh`. */
function showTime(time: string): void {
  const timer = mirror.querySelector('[data-testid="tv-timer"]');
  if (timer !== null) timer.textContent = time;
}

function switchLanguage(): void {
  language.toggle();
  refresh();
}

// Also draws the first view.
watchFullScreen(location.hostname, matchMedia('(display-mode: fullscreen)'), (needed) => {
  model = { ...model, remindsOfFullScreen: needed };
  refresh();
});

// Only secure pages have it: on the laptop itself, but not at the address of the network.
keepScreenOn('wakeLock' in navigator ? navigator.wakeLock : undefined, document);

// On the window, not in a scene, so it works on every screen of the TV.
window.addEventListener('keydown', (event) => {
  if (isLanguageKey(event)) switchLanguage();
});

createConnection({
  url: wsUrl(location, 'tv'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => {
    model = applyStatus(model, status);
    refresh();
  },
  onMessage: (msg) => {
    model = applyMessage(model, msg, performance.now());
    refresh();
    waitForFeedings();
  },
});

const limit = pictureLimit(location.search);
const wantedSize = (): Size =>
  pictureSize({ width: innerWidth, height: innerHeight }, devicePixelRatio, limit);

/** How often the window is compared with the drawing. */
const FOLLOW_MS = 200;

function startPicture(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    ...wantedSize(),
    backgroundColor: palette.night.css,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // The first one starts by itself; each scene switches to another when the view says so.
    scene: [
      new LobbyScene(() => view, switchLanguage),
      new RoomScene(() => view, switchLanguage, showTime),
      new FactoryScene(() => view, switchLanguage),
      new EndingScene(() => view, switchLanguage),
    ],
  });

  // Not `resize` and `matchMedia`: a change of only the pixel ratio may come without any event. The drawing waits until
  // the window stops changing.
  let previousSize = wantedSize();
  setInterval(() => {
    const wanted = wantedSize();
    const next = settledSize(previousSize, wanted, game.scale.gameSize);
    previousSize = wanted;
    if (next) game.scale.setGameSize(next.width, next.height);
  }, FOLLOW_MS);
}

/** Longer than the home network ever needs; then a game with other letters is better than an empty screen. */
const FONT_WAIT_MS = 3000;

/** Own fonts, or the one of the device when they do not come; never changed later, so that no text jumps. */
async function startPictureWithFonts(): Promise<void> {
  if (!(await loadOwnFonts(document.fonts, FONT_WAIT_MS))) useDeviceFont();
  startPicture();
}
void startPictureWithFonts();
