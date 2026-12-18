import * as Phaser from 'phaser';
import { createConnection } from '../common/connection';
import { palette } from '../common/palette';
import { wsUrl } from '../common/wsUrl';
import { ConnectionTestScene } from './ConnectionTestScene';
import { t } from './strings';
import { applyMessage, applyStatus, initialTvModel, type TvModel } from './tvModel';
import { tvTexts, type TvTexts } from './tvTexts';

let model: TvModel = initialTvModel;

const mirror = {
  status: document.querySelector('[data-testid="tv-status"]'),
  phones: document.querySelector('[data-testid="tv-phones"]'),
  notice: document.querySelector('[data-testid="tv-notice"]'),
};

function readTexts(now: number): TvTexts {
  const texts = tvTexts(model, now);
  for (const key of ['status', 'phones', 'notice'] as const) {
    const el = mirror[key];
    if (el && el.textContent !== texts[key]) el.textContent = texts[key];
  }
  return texts;
}

createConnection({
  url: wsUrl(location, 'tv'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => {
    model = applyStatus(model, status);
  },
  onMessage: (msg) => {
    model = applyMessage(model, msg, performance.now());
  },
});

document.title = t.title;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: palette.night.css,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: new ConnectionTestScene(readTexts),
});
