import type { TvView } from '../../shared/game/tvView';
import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';
import { currentFeedings, feedingsAfter, type Feeding } from './feedings';

export type LobbyInfo = Extract<ServerMessage, { t: 'lobbyInfo' }>;

export interface TvModel {
  readonly status: ConnectionStatus;
  /** The last one received; stays on screen while disconnected. `null` before the first. */
  readonly lobby: LobbyInfo | null;
  /** The started game; `null` in the lobby. Also stays on screen while disconnected. */
  readonly game: TvView | null;
  /** Those that the TV still tells about, the newest at the end. */
  readonly feedings: readonly Feeding[];
}

export const initialTvModel: TvModel = { status: 'connecting', lobby: null, game: null, feedings: [] };

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return { ...model, status };
}

/** `now` is the time of the message, on any clock that only goes forward. */
export function applyMessage(model: TvModel, msg: ServerMessage, now: number): TvModel {
  switch (msg.t) {
    case 'lobbyInfo':
      return { ...model, lobby: msg, game: null, feedings: [] };
    case 'tvView':
      return { ...model, game: msg, feedings: feedingsAfter(model.feedings, model.game, msg, now) };
    default:
      return model;
  }
}

/** The same model when no sentence about a feeding has ended. */
export function withoutOldFeedings(model: TvModel, now: number): TvModel {
  const feedings = currentFeedings(model.feedings, now);
  return feedings.length === model.feedings.length ? model : { ...model, feedings };
}
