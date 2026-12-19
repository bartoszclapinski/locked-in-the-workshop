import type { Direction } from '../../shared/grid/direction';
import type { ElfId } from '../../shared/lobby/elves';
import { createConnection, type SocketLike } from '../common/connection';
import {
  applyMessage,
  applyStatus,
  chooseElf,
  initialPhoneModel,
  move,
  playHere,
  setReady,
  start,
  submit,
  typeCode,
  typeName,
  type PhoneModel,
  type PhoneStep,
} from './phoneModel';
import type { SeatStorage } from './seatStorage';

export interface PhoneSessionOptions {
  url: string;
  createSocket: (url: string) => SocketLike;
  /** Query of the page address, e.g. `?room=MROZ`. */
  search: string;
  /** Where the browser remembers the seat. */
  seats: SeatStorage;
  /** Called with every new model, for the first time before `createPhoneSession` returns. */
  onChange: (model: PhoneModel) => void;
}

export interface PhoneSession {
  typeName(name: string): void;
  typeCode(code: string): void;
  submit(): void;
  playHere(): void;
  chooseElf(elf: ElfId): void;
  setReady(ready: boolean): void;
  start(): void;
  move(dir: Direction): void;
  /** The browser says that the network is gone. */
  networkGone(): void;
  /** The network is back, or the page is visible again. */
  networkBack(): void;
  close(): void;
}

/** Connects the phone model to the server; knows nothing about the DOM. */
export function createPhoneSession(options: PhoneSessionOptions): PhoneSession {
  const { seats } = options;
  let model = initialPhoneModel(options.search, seats.read());

  const update = (next: PhoneModel): void => {
    if (next.token !== model.token) {
      if (next.token !== null) seats.save({ token: next.token, room: next.code });
      else if (model.token !== null) seats.forget(model.token);
    }
    model = next;
    options.onChange(model);
  };
  const take = (step: PhoneStep): void => {
    update(step.model);
    if (step.send !== null) connection.send(step.send);
  };

  const connection = createConnection({
    url: options.url,
    createSocket: options.createSocket,
    onStatus: (status) => take(applyStatus(model, status)),
    onMessage: (msg) => update(applyMessage(model, msg)),
  });

  return {
    typeName: (name) => update(typeName(model, name)),
    typeCode: (code) => update(typeCode(model, code)),
    submit: () => take(submit(model)),
    playHere: () => take(playHere(model)),
    chooseElf: (elf) => take(chooseElf(model, elf)),
    setReady: (ready) => take(setReady(model, ready)),
    start: () => take(start(model)),
    move: (dir) => take(move(model, dir)),
    networkGone: () => connection.drop(),
    networkBack: () => connection.renew(),
    close: () => connection.close(),
  };
}
