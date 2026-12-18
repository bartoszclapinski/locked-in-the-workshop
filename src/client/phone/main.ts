import { PROTOCOL_VERSION } from '../../shared/protocol';
import { createConnection } from '../common/connection';
import { wsUrl } from '../common/wsUrl';
import {
  applyMessage,
  applyStatus,
  canPing,
  initialPhoneModel,
  recordPing,
  type PhoneModel,
} from './phoneModel';
import { t } from './strings';

function element<T extends HTMLElement>(testId: string): T {
  const found = document.querySelector<T>(`[data-testid="${testId}"]`);
  if (!found) throw new Error(`missing element ${testId}`);
  return found;
}

const statusEl = element('phone-status');
const labelEl = element('phone-label');
const pingButton = element<HTMLButtonElement>('ping-button');
const rttEl = element('phone-rtt');

let model: PhoneModel = initialPhoneModel;
let nextPingId = 0;

function render(): void {
  statusEl.textContent = t[model.status];
  labelEl.textContent = model.phoneNumber === null ? '' : t.phoneLabel(model.phoneNumber);
  pingButton.disabled = !canPing(model);
  rttEl.textContent = model.lastRttMs === null ? '' : t.rtt(model.lastRttMs);
}

const connection = createConnection({
  url: wsUrl(location, 'phone'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => {
    model = applyStatus(model, status);
    render();
  },
  onMessage: (msg) => {
    model = applyMessage(model, msg, performance.now());
    render();
  },
});

pingButton.addEventListener('click', () => {
  const id = nextPingId++;
  if (connection.send({ v: PROTOCOL_VERSION, t: 'ping', id })) {
    model = recordPing(model, id, performance.now());
  }
});

document.title = t.title;
pingButton.textContent = t.ping;
render();
