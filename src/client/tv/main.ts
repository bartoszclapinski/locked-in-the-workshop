import * as Phaser from 'phaser';
import { createConnection } from '../common/connection';
import { createLanguageSetting } from '../common/languageSetting';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { LobbyScene } from './LobbyScene';
import { RoomScene } from './RoomScene';
import { isLanguageKey } from './languageKey';
import { renderMirror } from './mirror';
import { pictureLimit, pictureSize, type Size } from './pictureSize';
import { tvScreen } from './roomView';
import { strings } from './strings';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';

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

function switchLanguage(): void {
  language.toggle();
  refresh();
}

refresh();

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
    model = applyMessage(model, msg);
    refresh();
  },
});

const limit = pictureLimit(location.search);
const wantedSize = (): Size =>
  pictureSize({ width: innerWidth, height: innerHeight }, devicePixelRatio, limit);

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  ...wantedSize(),
  backgroundColor: palette.night.css,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // The first one starts by itself; each scene switches to the other when the view says so.
  scene: [new LobbyScene(() => view, switchLanguage), new RoomScene(() => view, switchLanguage)],
});
