import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export const NOTICE_MS = 2000;

export interface TvModel {
  status: ConnectionStatus;
  /** Connected phones; `null` while unknown (before the first status or while disconnected). */
  phones: number | null;
  /** Latest ping and when it arrived (ms, same clock as `now` in `visibleNotice`). */
  notice: { phoneNumber: number; at: number } | null;
}

export const initialTvModel: TvModel = { status: 'connecting', phones: null, notice: null };

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return status === 'connected' ? { ...model, status } : { status, phones: null, notice: null };
}

export function applyMessage(model: TvModel, msg: ServerMessage, now: number): TvModel {
  switch (msg.t) {
    case 'status':
      return { ...model, phones: msg.phones };
    case 'pinged':
      return { ...model, notice: { phoneNumber: msg.phoneNumber, at: now } };
    default:
      return model;
  }
}

export function visibleNotice(model: TvModel, now: number): { phoneNumber: number } | null {
  if (model.notice === null || now - model.notice.at >= NOTICE_MS) return null;
  return { phoneNumber: model.notice.phoneNumber };
}
