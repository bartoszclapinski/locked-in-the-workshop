import * as Phaser from 'phaser';
import { createConnection } from '../common/connection';
import { createLanguageSetting } from '../common/languageSetting';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { LobbyScene } from './LobbyScene';
import { isLanguageKey } from './languageKey';
import { lobbyView } from './lobbyView';
import { renderMirror } from './mirror';
import { strings } from './strings';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';

const mirror = document.createElement('div');
mirror.className = 'mirror';
mirror.ariaLive = 'polite';
document.body.append(mirror);

let model = initialTvModel;
const language = createLanguageSetting('tv', () => localStorage);
let view = lobbyView(model, language.current);

function refresh(): void {
  view = lobbyView(model, language.current);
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

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: palette.night.css,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: new LobbyScene(() => view, switchLanguage),
});
