import * as Phaser from 'phaser';
import { createConnection } from '../common/connection';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { LobbyScene } from './LobbyScene';
import { lobbyView } from './lobbyView';
import { renderMirror } from './mirror';
import { t } from './strings';
import { applyMessage, applyStatus, initialTvModel, type TvModel } from './tvModel';

const mirror = document.createElement('div');
mirror.className = 'mirror';
mirror.ariaLive = 'polite';
document.body.append(mirror);

let model = initialTvModel;
let view = lobbyView(model);

function update(next: TvModel): void {
  model = next;
  view = lobbyView(model);
  renderMirror(mirror, view);
}

document.title = t.title;

createConnection({
  url: wsUrl(location, 'tv'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => update(applyStatus(model, status)),
  onMessage: (msg) => update(applyMessage(model, msg)),
});

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: palette.night.css,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: new LobbyScene(() => view),
});
