import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export type LobbyInfo = Extract<ServerMessage, { t: 'lobbyInfo' }>;

export interface TvModel {
  readonly status: ConnectionStatus;
  /** The last one received; stays on screen while disconnected. `null` before the first. */
  readonly lobby: LobbyInfo | null;
}

export const initialTvModel: TvModel = { status: 'connecting', lobby: null };

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return { ...model, status };
}

export function applyMessage(model: TvModel, msg: ServerMessage): TvModel {
  return msg.t === 'lobbyInfo' ? { ...model, lobby: msg } : model;
}
