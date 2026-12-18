import { PROTOCOL_VERSION, type ServerToPhoneMessage, type ServerToTvMessage } from '../shared/protocol';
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

  private status(): ServerToTvMessage {
    return { v: PROTOCOL_VERSION, t: 'status', phones: this.phones.size };
  }

  private broadcastToTvs(msg: ServerToTvMessage): void {
    for (const tv of this.tvs) tv.send(msg);
  }
}
