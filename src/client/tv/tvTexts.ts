import { t } from './strings';
import type { TvModel } from './tvModel';

export interface TvTexts {
  status: string;
  phones: string;
}

/** Everything the TV shows as text; rendered by Phaser and mirrored into the DOM for tests and screen readers. */
export function tvTexts(model: TvModel): TvTexts {
  return { status: t[model.status], phones: model.phones === null ? '' : t.phones(model.phones) };
}
