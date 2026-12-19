import {
  canStart,
  createLobby,
  hostOf,
  joinLobby,
  leaveLobby,
  type LobbyState,
  type PlayerId,
} from '../shared/lobby/lobby';
import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  type ErrorCode,
  type ServerToPhoneMessage,
  type ServerToTvMessage,
} from '../shared/protocol';

export interface Peer<M> {
  send(msg: M): void;
}
export type TvPeer = Peer<ServerToTvMessage>;
export type PhonePeer = Peer<ServerToPhoneMessage>;

/** Holds the lobby state and knows which connection belongs to which player. The rules are in `src/shared/lobby`. */
export class Hub {
  private readonly tvs = new Set<TvPeer>();
  /** Joined phones only. */
  private readonly players = new Map<PhonePeer, PlayerId>();
  private lobby: LobbyState;

  constructor(
    room: string,
    private readonly joinUrl: string | null,
  ) {
    this.lobby = createLobby(room);
  }

  addTv(tv: TvPeer): void {
    this.tvs.add(tv);
    tv.send(this.lobbyInfo());
  }

  removeTv(tv: TvPeer): void {
    this.tvs.delete(tv);
  }

  removePhone(phone: PhonePeer): void {
    const id = this.players.get(phone);
    if (id === undefined) return;
    this.players.delete(phone);
    this.updateLobby(leaveLobby(this.lobby, id));
  }

  /** A raw text frame from a phone; `null` means a frame that is not text (binary). */
  onPhoneMessage(phone: PhonePeer, raw: string | null): void {
    const parsed =
      raw === null
        ? { ok: false as const, reason: 'binary frames are not supported' }
        : parsePhoneMessage(raw);
    if (!parsed.ok) {
      phone.send(error('badMessage', parsed.reason));
      return;
    }
    const { msg } = parsed;
    switch (msg.t) {
      case 'join':
        this.join(phone, msg);
        break;
      default:
        phone.send(error('notAllowed', `${msg.t} is not possible now`));
    }
  }

  /** The TV sends nothing in protocol v0. */
  onTvMessage(tv: TvPeer): void {
    tv.send(error('badMessage', 'the tv sends no messages in protocol v0'));
  }

  private join(phone: PhonePeer, request: { room: string; name: string }): void {
    if (this.players.has(phone)) {
      phone.send(error('alreadyJoined', 'this connection has already joined'));
      return;
    }
    const result = joinLobby(this.lobby, request);
    if (!result.ok) {
      phone.send(error(result.code, `join refused: ${result.code}`));
      return;
    }
    const { id, name } = result.player;
    this.players.set(phone, id);
    phone.send({ v: PROTOCOL_VERSION, t: 'welcome', playerId: id, name });
    this.updateLobby(result.state);
  }

  private updateLobby(next: LobbyState): void {
    this.lobby = next;
    const info = this.lobbyInfo();
    for (const tv of this.tvs) tv.send(info);
  }

  private lobbyInfo(): ServerToTvMessage {
    const { room, players } = this.lobby;
    return {
      v: PROTOCOL_VERSION,
      t: 'lobbyInfo',
      room,
      joinUrl: this.joinUrl,
      players,
      hostId: hostOf(this.lobby)?.id ?? null,
      canStart: canStart(this.lobby),
    };
  }
}

/** `message` is a technical text; the phone picks the player's text by `code`. */
function error(code: ErrorCode, message: string): ServerToPhoneMessage & ServerToTvMessage {
  return { v: PROTOCOL_VERSION, t: 'error', code, message };
}
