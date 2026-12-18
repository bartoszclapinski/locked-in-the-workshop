import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export interface PhoneModel {
  status: ConnectionStatus;
  phoneNumber: number | null;
  /** Send time (ms, `performance.now()`) of pings still waiting for a pong, by ping id. */
  pending: Readonly<Record<number, number>>;
  lastRttMs: number | null;
}

export const initialPhoneModel: PhoneModel = {
  status: 'connecting',
  phoneNumber: null,
  pending: {},
  lastRttMs: null,
};

export function canPing(model: PhoneModel): boolean {
  return model.status === 'connected';
}

export function applyStatus(model: PhoneModel, status: ConnectionStatus): PhoneModel {
  return { ...model, status, pending: status === 'connected' ? model.pending : {} };
}

export function recordPing(model: PhoneModel, id: number, sentAt: number): PhoneModel {
  return { ...model, pending: { ...model.pending, [id]: sentAt } };
}

export function applyMessage(model: PhoneModel, msg: ServerMessage, now: number): PhoneModel {
  switch (msg.t) {
    case 'welcome':
      return { ...model, phoneNumber: msg.phoneNumber };
    case 'pong': {
      const sentAt = model.pending[msg.id];
      if (sentAt === undefined) return model;
      const pending = Object.fromEntries(
        Object.entries(model.pending).filter(([id]) => Number(id) !== msg.id),
      );
      return { ...model, pending, lastRttMs: Math.round(now - sentAt) };
    }
    default:
      return model;
  }
}
