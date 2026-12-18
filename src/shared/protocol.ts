// Network messages between the server, the TV and the phones (see docs/architecture/PROTOCOL.md).
// Every message is JSON `{ v, t, ...fields }`; `v` is the protocol version.

import type { LobbyPlayer, PlayerId } from './lobby/lobby';

export const PROTOCOL_VERSION = 0;
type Version = typeof PROTOCOL_VERSION;

export type ErrorCode = 'badMessage' | 'wrongRoom' | 'roomFull' | 'badName' | 'alreadyJoined';

/** Phone → server. */
export type PhoneMessage = { v: Version; t: 'join'; room: string; name: string };

/** Server → phone. */
export type ServerToPhoneMessage =
  | { v: Version; t: 'welcome'; playerId: PlayerId; name: string }
  | { v: Version; t: 'error'; code: ErrorCode; message: string };

/** Server → TV. */
export type ServerToTvMessage =
  | { v: Version; t: 'status'; phones: number }
  | { v: Version; t: 'lobbyInfo'; room: string; joinUrl: string | null; players: readonly LobbyPlayer[] }
  | { v: Version; t: 'error'; code: ErrorCode; message: string };

export type ServerMessage = ServerToPhoneMessage | ServerToTvMessage;

export type ParseResult<T> = { ok: true; msg: T } | { ok: false; reason: string };

type Fields = Record<string, unknown>;

const ERROR_CODES: readonly string[] = [
  'badMessage',
  'wrongRoom',
  'roomFull',
  'badName',
  'alreadyJoined',
] satisfies ErrorCode[];

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/** `null` when the value is not a list of `{ id, name }`. */
function readPlayers(value: unknown): LobbyPlayer[] | null {
  if (!Array.isArray(value)) return null;
  const players: LobbyPlayer[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { id, name } = item as Fields;
    if (!isNonEmptyString(id) || !isNonEmptyString(name)) return null;
    players.push({ id, name });
  }
  return players;
}

function readEnvelope(raw: string): ParseResult<Fields & { t: string }> {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'not valid JSON' };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { ok: false, reason: 'message must be a JSON object' };
  }
  const fields = data as Fields;
  if (fields.v !== PROTOCOL_VERSION) {
    return { ok: false, reason: `field v must be ${PROTOCOL_VERSION}` };
  }
  if (typeof fields.t !== 'string') {
    return { ok: false, reason: 'field t must be a string' };
  }
  return { ok: true, msg: { ...fields, t: fields.t } };
}

function invalidField(t: string, field: string): { ok: false; reason: string } {
  return { ok: false, reason: `invalid field ${field} in ${t}` };
}

export function parsePhoneMessage(raw: string): ParseResult<PhoneMessage> {
  const envelope = readEnvelope(raw);
  if (!envelope.ok) return envelope;
  const m = envelope.msg;
  switch (m.t) {
    case 'join':
      if (typeof m.room !== 'string') return invalidField(m.t, 'room');
      if (typeof m.name !== 'string') return invalidField(m.t, 'name');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'join', room: m.room, name: m.name } };
    default:
      return { ok: false, reason: `unknown message type ${m.t}` };
  }
}

export function parseServerMessage(raw: string): ParseResult<ServerMessage> {
  const envelope = readEnvelope(raw);
  if (!envelope.ok) return envelope;
  const m = envelope.msg;
  const v = PROTOCOL_VERSION;
  switch (m.t) {
    case 'welcome':
      if (!isNonEmptyString(m.playerId)) return invalidField(m.t, 'playerId');
      if (!isNonEmptyString(m.name)) return invalidField(m.t, 'name');
      return { ok: true, msg: { v, t: 'welcome', playerId: m.playerId, name: m.name } };
    case 'error':
      if (typeof m.code !== 'string' || !ERROR_CODES.includes(m.code)) return invalidField(m.t, 'code');
      if (typeof m.message !== 'string') return invalidField(m.t, 'message');
      return { ok: true, msg: { v, t: 'error', code: m.code as ErrorCode, message: m.message } };
    case 'status':
      if (!isNonNegativeInt(m.phones)) return invalidField(m.t, 'phones');
      return { ok: true, msg: { v, t: 'status', phones: m.phones } };
    case 'lobbyInfo': {
      if (!isNonEmptyString(m.room)) return invalidField(m.t, 'room');
      if (m.joinUrl !== null && typeof m.joinUrl !== 'string') return invalidField(m.t, 'joinUrl');
      const players = readPlayers(m.players);
      if (players === null) return invalidField(m.t, 'players');
      return { ok: true, msg: { v, t: 'lobbyInfo', room: m.room, joinUrl: m.joinUrl, players } };
    }
    default:
      return { ok: false, reason: `unknown message type ${m.t}` };
  }
}
