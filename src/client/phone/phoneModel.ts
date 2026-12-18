import { normalizePlayerName } from '../../shared/lobby/playerName';
import { normalizeRoomCode } from '../../shared/lobby/roomCode';
import {
  PROTOCOL_VERSION,
  type ErrorCode,
  type PhoneMessage,
  type ServerMessage,
} from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export interface PhoneModel {
  readonly status: ConnectionStatus;
  /** As typed, used again for the rejoin; the final name may have a number added. */
  readonly name: string;
  /** From the address or typed. */
  readonly code: string;
  readonly askCode: boolean;
  /** A `join` was sent and has no answer yet. */
  readonly joining: boolean;
  /** The final name; not `null` = the waiting screen. */
  readonly joinedName: string | null;
  readonly error: ErrorCode | null;
}

export interface PhoneStep {
  model: PhoneModel;
  send: PhoneMessage | null;
}

/** `search` is the query of the page address, e.g. `?room=MROZ` from the QR code. */
export function initialPhoneModel(search: string): PhoneModel {
  const code = new URLSearchParams(search).get('room')?.trim() ?? '';
  return {
    status: 'connecting',
    name: '',
    code,
    askCode: code === '',
    joining: false,
    joinedName: null,
    error: null,
  };
}

/** A phone that had joined joins again by itself when the connection comes back. */
export function applyStatus(model: PhoneModel, status: ConnectionStatus): PhoneStep {
  const next = { ...model, status, joining: false };
  return status === 'connected' && model.joinedName !== null ? join(next) : { model: next, send: null };
}

export function applyMessage(model: PhoneModel, msg: ServerMessage): PhoneModel {
  switch (msg.t) {
    case 'welcome':
      return { ...model, joining: false, joinedName: msg.name, error: null };
    case 'error': {
      if (!model.joining) return model;
      const refused = { ...model, joining: false, joinedName: null, error: msg.code };
      return msg.code === 'wrongRoom' ? { ...refused, askCode: true, code: '' } : refused;
    }
    default:
      return model;
  }
}

export function typeName(model: PhoneModel, name: string): PhoneModel {
  return { ...model, name, error: null };
}

export function typeCode(model: PhoneModel, code: string): PhoneModel {
  return { ...model, code, error: null };
}

export function canSubmit(model: PhoneModel): boolean {
  return (
    model.status === 'connected' &&
    !model.joining &&
    model.joinedName === null &&
    normalizePlayerName(model.name) !== null &&
    normalizeRoomCode(model.code) !== ''
  );
}

export function submit(model: PhoneModel): PhoneStep {
  return canSubmit(model) ? join({ ...model, error: null }) : { model, send: null };
}

function join(model: PhoneModel): PhoneStep {
  return {
    model: { ...model, joining: true },
    send: { v: PROTOCOL_VERSION, t: 'join', room: model.code, name: model.name },
  };
}
