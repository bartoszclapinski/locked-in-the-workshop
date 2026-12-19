import {
  canStart,
  createLobby,
  hostOf,
  joinLobby,
  leaveLobby,
  type LobbyState,
  type PlayerId,
} from '../shared/lobby/lobby';
import { reduceLobby, type LobbyAction } from '../shared/lobby/reduceLobby';
import { viewForPlayer, viewForTv } from '../shared/lobby/views';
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
    tv.send(this.tvMessage());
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
    if (msg.t === 'join') this.join(phone, msg);
    else this.act(phone, msg);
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

  private act(phone: PhonePeer, action: LobbyAction): void {
    const result = reduceLobby(this.lobby, this.players.get(phone), action);
    if (result.ok) this.updateLobby(result.state);
    else phone.send(error(result.code, `${action.t} refused: ${result.code}`));
  }

  /** Sends full snapshots to everybody, unless nothing has changed. */
  private updateLobby(next: LobbyState): void {
    if (next === this.lobby) return;
    this.lobby = next;
    for (const [phone, id] of this.players) {
      phone.send({ v: PROTOCOL_VERSION, t: 'phoneView', ...viewForPlayer(next, id) });
    }
    const tvMessage = this.tvMessage();
    for (const tv of this.tvs) tv.send(tvMessage);
  }

  private tvMessage(): ServerToTvMessage {
    if (this.lobby.started) return { v: PROTOCOL_VERSION, t: 'tvView', ...viewForTv(this.lobby) };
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
