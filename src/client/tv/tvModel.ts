import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export interface TvModel {
  readonly status: ConnectionStatus;
  /** Connected phones; `null` while unknown (before the first status or while disconnected). */
  readonly phones: number | null;
}

export const initialTvModel: TvModel = { status: 'connecting', phones: null };

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return status === 'connected' ? { ...model, status } : { status, phones: null };
}

export function applyMessage(model: TvModel, msg: ServerMessage): TvModel {
  return msg.t === 'status' ? { ...model, phones: msg.phones } : model;
}
