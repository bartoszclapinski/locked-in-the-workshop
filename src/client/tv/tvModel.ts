import type { TvRoomView } from '../../shared/game/tvView';
import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export type LobbyInfo = Extract<ServerMessage, { t: 'lobbyInfo' }>;

export interface TvModel {
  readonly status: ConnectionStatus;
  /** The last one received; stays on screen while disconnected. `null` before the first. */
  readonly lobby: LobbyInfo | null;
  /** The started game; `null` in the lobby. Also stays on screen while disconnected. */
  readonly game: TvRoomView | null;
}

export const initialTvModel: TvModel = { status: 'connecting', lobby: null, game: null };

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return { ...model, status };
}

export function applyMessage(model: TvModel, msg: ServerMessage): TvModel {
  switch (msg.t) {
    case 'lobbyInfo':
      return { ...model, lobby: msg, game: null };
    case 'tvView':
      return msg.scene === 'map' ? model : { ...model, game: msg };
    default:
      return model;
  }
}
