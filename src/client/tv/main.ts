import * as Phaser from 'phaser';
import { FILM_MS } from '../../shared/game/film';
import { createConnection } from '../common/connection';
import { createLanguageSetting } from '../common/languageSetting';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { EndingScene } from './EndingScene';
import { FactoryScene } from './FactoryScene';
import { FilmScene } from './FilmScene';
import { LobbyScene } from './LobbyScene';
import { RoomScene } from './RoomScene';
import { nextEnd } from './feedings';
import { nextFilmChange } from './film/filmTimes';
import { loadOwnFonts, useDeviceFont } from './fonts';
import { watchFullScreen } from './fullScreen';
import { renderMirror } from './mirror';
import { pictureLimit, pictureSize, settledSize, type Size } from './pictureSize';
import { tvScreen } from './roomView';
import { SILENT_NIGHT } from './sound/carol';
import { createEffects } from './sound/effects';
import { createFilmPlayer } from './sound/filmPlayer';
import { createMusicPlayer } from './sound/musicPlayer';
import { createMusicSetting } from './sound/musicSetting';
import { soundCues } from './sound/soundCues';
import { isTicking, musicShouldPlay } from './sound/soundState';
import { createTicker } from './sound/ticker';
import { keyMeaning } from './sound/tvKeys';
import { createWebAudioOutput } from './sound/webAudioOutput';
import { strings } from './strings';
import {
  MUSIC_NOTE_MS,
  applyMessage,
  applyStatus,
  initialTvModel,
  withMusic,
  withSound,
  withoutOldFeedings,
  withoutOldFilm,
  withoutOldMusicNote,
} from './tvModel';
import { keepScreenOn } from './wakeLock';

const mirror = document.createElement('div');
mirror.className = 'mirror';
mirror.ariaLive = 'polite';
document.body.append(mirror);

/** Longer than the home network ever needs; then a game with other letters is better than an empty screen. */
const FONT_WAIT_MS = 3000;

// Asked before the audio context is made, which may hold the page for most of a second: the limit counts from the start.
const ownFontsLoaded = loadOwnFonts(document.fonts, FONT_WAIT_MS);

// One audio context for the whole page, made at once: only then can it know that sound is allowed without a click.
const output = createWebAudioOutput(window);
const effects = output === null ? null : createEffects(output);
const ticker = output === null ? null : createTicker((isTock) => effects?.tick(isTock));
const music = output === null ? null : createMusicPlayer(output, SILENT_NIGHT);
const filmSound = output === null ? null : createFilmPlayer(output, () => performance.now());

const musicSetting = createMusicSetting(() => localStorage);

let model = {
  ...withSound(initialTvModel, output === null ? 'none' : 'starting'),
  musicOn: musicSetting.isOn,
};
const language = createLanguageSetting('tv', () => localStorage);
let view = tvScreen(model, language.current);

function refresh(): void {
  ticker?.update(isTicking(model) && model.sound === 'on');
  filmSound?.follow(model.filmStartedAt);
  music?.want(musicShouldPlay(model, performance.now()));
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

let filmTimer: number | undefined;

/** Waits for the next shot of the ending film, for its wishes and for its end, when the results come. */
function waitForFilm(): void {
  window.clearTimeout(filmTimer);
  const { filmStartedAt } = model;
  if (filmStartedAt === null) return;
  const next = nextFilmChange(performance.now() - filmStartedAt) ?? FILM_MS;
  filmTimer = window.setTimeout(
    () => {
      model = withoutOldFilm(model, performance.now());
      refresh();
      waitForFilm();
    },
    filmStartedAt + next - performance.now(),
  );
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

/** A browser that starts the context a moment later must not flash the line about the sound. */
const LOCK_GRACE_MS = 500;

function followSound(): void {
  if (output === null) return;
  const next = output.isRunning() ? 'on' : model.sound === 'starting' ? 'starting' : 'locked';
  model = withSound(model, next);
  refresh();
}

if (output !== null) {
  output.onStateChange(followSound);
  window.setTimeout(() => {
    model = withSound(model, output.isRunning() ? 'on' : 'locked');
    refresh();
  }, LOCK_GRACE_MS);
  // The first click or key anywhere on the page turns the sound on.
  window.addEventListener('pointerdown', () => output.unlock(), { capture: true });
  // For browsers a finger on a touch screen is a gesture only when it is lifted.
  window.addEventListener('pointerup', () => output.unlock(), { capture: true });
}

let musicNoteTimer: number | undefined;

/** M: the music stops or comes back, and the TV says so for a moment. */
function toggleMusic(): void {
  musicSetting.toggle();
  model = withMusic(model, musicSetting.isOn, performance.now());
  refresh();
  window.clearTimeout(musicNoteTimer);
  musicNoteTimer = window.setTimeout(() => {
    model = withoutOldMusicNote(model, performance.now());
    refresh();
  }, MUSIC_NOTE_MS);
}

// On the window, not in a scene, so it works on every screen of the TV.
window.addEventListener('keydown', (event) => {
  // Read before the key unlocks the sound: the key that turns it on never mutes.
  const meaning = keyMeaning(event, model.sound);
  if (meaning.language) switchLanguage();
  if (meaning.music) toggleMusic();
  output?.unlock();
});

createConnection({
  url: wsUrl(location, 'tv'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => {
    model = applyStatus(model, status);
    refresh();
  },
  onMessage: (msg) => {
    const before = model.game;
    model = applyMessage(model, msg, performance.now());
    refresh();
    waitForFeedings();
    waitForFilm();
    // Last, so that no problem with the sound can stop the picture.
    if (msg.t === 'tvView') effects?.play(soundCues(before, msg), performance.now());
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
    // The sound has its own context; Phaser must not make a second one.
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // The first one starts by itself; each scene switches to another when the view says so.
    scene: [
      new LobbyScene(() => view, switchLanguage),
      new RoomScene(() => view, switchLanguage, showTime),
      new FactoryScene(() => view, switchLanguage),
      new FilmScene(() => view),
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

/** Own fonts, or the one of the device when they do not come; never changed later, so that no text jumps. */
async function startPictureWithFonts(): Promise<void> {
  if (!(await ownFontsLoaded)) useDeviceFont();
  startPicture();
}
void startPictureWithFonts();
