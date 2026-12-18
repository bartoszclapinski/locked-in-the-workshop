import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  type ServerToPhoneMessage,
  type ServerToTvMessage,
} from '../shared/protocol';
import { lowestFreeNumber } from './phoneNumbers';

export interface Peer<M> {
  send(msg: M): void;
}
export type TvPeer = Peer<ServerToTvMessage>;
export type PhonePeer = Peer<ServerToPhoneMessage>;

/** Connection bookkeeping for the skeleton: which TVs and phones are connected and their phone numbers. */
export class Hub {
  private readonly tvs = new Set<TvPeer>();
  private readonly phones = new Map<PhonePeer, number>();

  addTv(tv: TvPeer): void {
    this.tvs.add(tv);
    tv.send(this.status());
  }

  removeTv(tv: TvPeer): void {
    this.tvs.delete(tv);
  }

  addPhone(phone: PhonePeer): void {
    const phoneNumber = lowestFreeNumber(new Set(this.phones.values()));
    this.phones.set(phone, phoneNumber);
    phone.send({ v: PROTOCOL_VERSION, t: 'welcome', phoneNumber });
    this.broadcastToTvs(this.status());
  }

  removePhone(phone: PhonePeer): void {
    if (this.phones.delete(phone)) this.broadcastToTvs(this.status());
  }

  /** A raw text frame from a phone; `null` means a frame that is not text (binary). */
  onPhoneMessage(phone: PhonePeer, raw: string | null): void {
    const phoneNumber = this.phones.get(phone);
    if (phoneNumber === undefined) return;
    const parsed =
      raw === null
        ? { ok: false as const, reason: 'binary frames are not supported' }
        : parsePhoneMessage(raw);
    if (!parsed.ok) {
      phone.send(badMessage(parsed.reason));
      return;
    }
    if (parsed.msg.t === 'join') {
      phone.send(badMessage('join is not supported yet'));
      return;
    }
    phone.send({ v: PROTOCOL_VERSION, t: 'pong', id: parsed.msg.id });
    this.broadcastToTvs({ v: PROTOCOL_VERSION, t: 'pinged', phoneNumber });
  }

  /** The TV sends nothing in protocol v0. */
  onTvMessage(tv: TvPeer): void {
    tv.send(badMessage('the tv sends no messages in protocol v0'));
  }

  private status(): ServerToTvMessage {
    return { v: PROTOCOL_VERSION, t: 'status', phones: this.phones.size };
  }

  private broadcastToTvs(msg: ServerToTvMessage): void {
    for (const tv of this.tvs) tv.send(msg);
  }
}

function badMessage(message: string): ServerToPhoneMessage & ServerToTvMessage {
  return { v: PROTOCOL_VERSION, t: 'error', code: 'badMessage', message };
}
