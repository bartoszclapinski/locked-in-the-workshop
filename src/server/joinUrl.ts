import { normalizeRoomCode } from '../shared/lobby/roomCode';

/** The address in the QR code; `null` when the laptop has no network address. */
export function buildJoinUrl(address: string | null, port: number, room: string): string | null {
  return address === null ? null : `http://${address}:${port}/phone/?room=${normalizeRoomCode(room)}`;
}
