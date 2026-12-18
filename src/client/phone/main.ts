import { createConnection } from '../common/connection';
import { wsUrl } from '../common/wsUrl';
import { applyStatus, initialPhoneModel, type PhoneModel } from './phoneModel';
import { t } from './strings';

function element<T extends HTMLElement>(testId: string): T {
  const found = document.querySelector<T>(`[data-testid="${testId}"]`);
  if (!found) throw new Error(`missing element ${testId}`);
  return found;
}

const statusEl = element('phone-status');

let model: PhoneModel = initialPhoneModel;

function render(): void {
  statusEl.textContent = t[model.status];
}

createConnection({
  url: wsUrl(location, 'phone'),
  createSocket: (url) => new WebSocket(url),
  onStatus: (status) => {
    model = applyStatus(model, status);
    render();
  },
  onMessage: () => {},
});

document.title = t.title;
render();
