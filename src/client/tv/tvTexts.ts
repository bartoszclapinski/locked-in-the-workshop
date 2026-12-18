import { t } from './strings';
import { visibleNotice, type TvModel } from './tvModel';

export interface TvTexts {
  status: string;
  phones: string;
  notice: string;
}

/** Everything the TV shows as text; rendered by Phaser and mirrored into the DOM for tests and screen readers. */
export function tvTexts(model: TvModel, now: number): TvTexts {
  const notice = visibleNotice(model, now);
  return {
    status: model.status === 'disconnected' ? `${t.disconnected} · ${t.reconnecting}` : t[model.status],
    phones: model.phones === null ? '' : t.phones(model.phones),
    notice: notice === null ? '' : t.pinged(notice.phoneNumber),
  };
}
