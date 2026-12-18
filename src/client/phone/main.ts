import { wsUrl } from '../common/wsUrl';
import { createPhoneSession } from './phoneSession';
import { t } from './strings';

function element<T extends HTMLElement>(testId: string): T {
  const found = document.querySelector<T>(`[data-testid="${testId}"]`);
  if (!found) throw new Error(`missing element ${testId}`);
  return found;
}

const statusEl = element('phone-status');

document.title = t.title;

createPhoneSession({
  url: wsUrl(location, 'phone'),
  createSocket: (url) => new WebSocket(url),
  search: location.search,
  onChange: (model) => {
    statusEl.textContent = t[model.status];
  },
});
