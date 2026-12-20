import { randomBytes } from 'node:crypto';
import { gameAfterLobbyChange, isWalking, withoutPrivate, type GameState } from '../shared/game/gameState';
import { openAfterWalk, startWalk } from '../shared/game/nextRoom';
import { viewForPhone, type PhoneView } from '../shared/game/phoneView';
import { settlePlates } from '../shared/game/plates';
import { playAgain } from '../shared/game/playAgain';
import { reduceGame, type GameAction } from '../shared/game/reduceGame';
import { viewForMap } from '../shared/game/tvMap';
import { viewForTv } from '../shared/game/tvView';
import {
  createLobby,
  dropExpiredSeats,
  joinLobby,
  markAbsent,
  type LobbyState,
  type PlayerId,
  type SeatLimits,
} from '../shared/lobby/lobby';
import { reduceLobby, type LobbyAction } from '../shared/lobby/reduceLobby';
import { lobbyForTv } from '../shared/lobby/views';
import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  type ErrorCode,
  type PhoneMessage,
  type ServerToPhoneMessage,
  type ServerToTvMessage,
} from '../shared/protocol';
import { roomAfter, roomOf, type Adventure, type Adventures } from '../shared/rooms/adventure';
import type { Room } from '../shared/rooms/room';

export interface Peer<M> {
  send(msg: M): void;
}
export type TvPeer = Peer<ServerToTvMessage>;
export type PhonePeer = Peer<ServerToPhoneMessage>;

type JoinRequest = Extract<PhoneMessage, { t: 'join' }>;

/** 128 bits cannot be guessed. */
const TOKEN_BYTES = 16;

/**
 * Holds the state of the lobby and the game and knows which connection belongs to which player.
 * The rules are in `src/shared/lobby` and `src/shared/game`.
 */
export class Hub {
  private readonly tvs = new Set<TvPeer>();
  /** Joined phones only. */
  private readonly players = new Map<PhonePeer, PlayerId>();
  /** Whose seat a secret token gives back. Never sent to anybody else and never logged. */
  private readonly seats = new Map<string, PlayerId>();
  private lobby: LobbyState;
  /** `null` before Start. */
  private game: GameState | null = null;

  constructor(
    room: string,
    private readonly joinUrl: string | null,
    private readonly adventures: Adventures,
    private readonly seatLimits: SeatLimits,
    private readonly walkMs: number,
    /** Asked once at every Start. */
    private readonly newSeed: () => number,
  ) {
    this.lobby = createLobby(room);
  }

  /**
   * On the chosen level. After the last seat it is Normal again while the game is being closed; that is safe, because
   * every level has the same ids of rooms.
   */
  private get adventure(): Adventure {
    return this.adventures[this.lobby.level];
  }

  /** The one that is played now; before Start the first one. */
  private get room(): Room {
    return roomOf(this.adventure, this.game?.roomId ?? null);
  }

  private get hasNextRoom(): boolean {
    return roomAfter(this.adventure, this.room.id) !== null;
  }

  addTv(tv: TvPeer): void {
    this.tvs.add(tv);
    tv.send(this.tvMessage());
  }

  removeTv(tv: TvPeer): void {
    this.tvs.delete(tv);
  }

  /** The seat of the player waits; `tick` ends it. */
  removePhone(phone: PhonePeer): void {
    const id = this.players.get(phone);
    if (id === undefined) return;
    this.players.delete(phone);
    this.updateLobby(markAbsent(this.lobby, id, performance.now()));
  }

  /**
   * Called regularly; ends the seats that have waited too long, opens the next room after the walk and finishes the
   * plates that were held long enough.
   */
  tick(): void {
    const now = performance.now();
    // First the seats: without players there is no next room.
    this.updateLobby(dropExpiredSeats(this.lobby, now, this.seatLimits));
    const game = openAfterWalk(this.game, this.lobby, this.adventure, now, this.walkMs);
    if (game !== null) this.changeGame(game);
    // On its own, because now `this.room` may be the next one.
    if (this.game !== null) this.changeGame(settlePlates(this.game, this.lobby, this.room, now));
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
      case 'move':
      case 'action':
      case 'inspect':
      case 'closePanel':
      case 'keypad':
        this.play(phone, msg);
        break;
      case 'nextRoom':
        this.nextRoom(phone);
        break;
      case 'playAgain':
        this.playAgain(phone);
        break;
      default:
        this.act(phone, msg);
    }
  }

  /** The TV sends nothing in protocol v0. */
  onTvMessage(tv: TvPeer): void {
    tv.send(error('badMessage', 'the tv sends no messages in protocol v0'));
  }

  /** A known token gives its seat to this phone, even if another connection still has it. */
  private join(phone: PhonePeer, { room, name, sessionToken = '' }: JoinRequest): void {
    if (this.players.has(phone)) {
      phone.send(error('alreadyJoined', 'this connection has already joined'));
      return;
    }
    const seat = this.seats.get(sessionToken);
    const result = joinLobby(this.lobby, { room, name, seat });
    if (!result.ok) {
      phone.send(error(result.code, `join refused: ${result.code}`));
      return;
    }
    const { player, state } = result;
    const token = player.id === seat ? sessionToken : randomBytes(TOKEN_BYTES).toString('base64url');
    this.seats.set(token, player.id);
    this.replaceOlderPhone(player.id);
    // An old message would appear again, because the page does not know that it has already shown it. A close-up and an
    // item in the hands belong to the page that has opened it and picked it up. The others must see the change, too:
    // the item may fall under another elf.
    const clean = withoutPrivate(this.game, this.lobby, player.id, this.room);
    if (clean !== null) this.changeGame(clean);
    this.players.set(phone, player.id);
    phone.send({
      v: PROTOCOL_VERSION,
      t: 'welcome',
      playerId: player.id,
      name: player.name,
      sessionToken: token,
    });
    // Nothing else has changed for the others when the loss of the older connection was not noticed.
    if (state === this.lobby) this.sendPhoneView(phone, player.id);
    else this.updateLobby(state);
  }

  /** From now on the older connection counts as not joined, so its close and its late messages do nothing. */
  private replaceOlderPhone(id: PlayerId): void {
    for (const [older, olderId] of this.players) {
      if (olderId !== id) continue;
      this.players.delete(older);
      older.send(error('replaced', 'a newer connection has taken this seat'));
    }
  }

  private act(phone: PhonePeer, action: LobbyAction): void {
    const result = reduceLobby(this.lobby, this.players.get(phone), action);
    if (result.ok) this.updateLobby(result.state);
    else phone.send(error(result.code, `${action.t} refused: ${result.code}`));
  }

  private nextRoom(phone: PhonePeer): void {
    const id = this.players.get(phone);
    const result = startWalk(this.game, this.lobby, id, this.adventure, performance.now());
    if (result.ok) this.changeGame(result.state);
    else phone.send(error(result.code, `nextRoom refused: ${result.code}`));
  }

  private playAgain(phone: PhonePeer): void {
    const id = this.players.get(phone);
    const result = playAgain(this.game, this.lobby, id, this.adventure, performance.now());
    if (result.ok) this.updateLobby(result.state);
    else phone.send(error(result.code, `playAgain refused: ${result.code}`));
  }

  private play(phone: PhonePeer, action: GameAction): void {
    const id = this.players.get(phone);
    const result = reduceGame(this.game, this.lobby, id, action, this.room, performance.now());
    if (!result.ok) {
      phone.send(error(result.code, `${action.t} refused: ${result.code}`));
      return;
    }
    this.changeGame(result.state);
  }

  /** Only the TVs and the phones whose view has changed get a message. */
  private changeGame(next: GameState): void {
    if (next === this.game) return;
    // The views are built field by field in a fixed order, so an equal text means an equal view.
    const tvBefore = JSON.stringify(this.tvMessage());
    const before = new Map([...this.players.values()].map((id) => [id, JSON.stringify(this.phoneView(id))]));
    this.game = next;
    if (JSON.stringify(this.tvMessage()) !== tvBefore) this.sendToTvs();
    for (const [other, id] of this.players) {
      if (JSON.stringify(this.phoneView(id)) !== before.get(id)) this.sendPhoneView(other, id);
    }
  }

  /** Sends full snapshots to everybody, unless nothing has changed. */
  private updateLobby(next: LobbyState): void {
    if (next === this.lobby) return;
    this.lobby = next;
    this.game = this.gameIn(next, performance.now());
    this.forgetEndedSeats();
    for (const [phone, id] of this.players) this.sendPhoneView(phone, id);
    this.sendToTvs();
  }

  private gameIn(lobby: LobbyState, now: number): GameState | null {
    if (!lobby.started) return null;
    return gameAfterLobbyChange(this.game, lobby, this.room, now, this.game?.seed ?? this.newSeed());
  }

  private forgetEndedSeats(): void {
    const ids = new Set(this.lobby.players.map(({ id }) => id));
    for (const [token, id] of this.seats) if (!ids.has(id)) this.seats.delete(token);
  }

  private sendPhoneView(phone: PhonePeer, id: PlayerId): void {
    phone.send({ v: PROTOCOL_VERSION, t: 'phoneView', ...this.phoneView(id) });
  }

  private phoneView(id: PlayerId): PhoneView {
    return viewForPhone(this.game, this.lobby, id, this.room, this.hasNextRoom);
  }

  private sendToTvs(): void {
    const message = this.tvMessage();
    for (const tv of this.tvs) tv.send(message);
  }

  private tvMessage(): ServerToTvMessage {
    if (this.game !== null) {
      const view = isWalking(this.game)
        ? viewForMap(this.game, this.lobby, this.adventure)
        : viewForTv(this.game, this.lobby, this.room, this.hasNextRoom);
      return { v: PROTOCOL_VERSION, t: 'tvView', ...view };
    }
    return { v: PROTOCOL_VERSION, t: 'lobbyInfo', joinUrl: this.joinUrl, ...lobbyForTv(this.lobby) };
  }
}

/** `message` is a technical text; the phone picks the player's text by `code`. */
function error(code: ErrorCode, message: string): ServerToPhoneMessage & ServerToTvMessage {
  return { v: PROTOCOL_VERSION, t: 'error', code, message };
}
