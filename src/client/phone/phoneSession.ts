import type { Direction } from '../../shared/grid/direction';
import type { ElfId } from '../../shared/lobby/elves';
import type { Level } from '../../shared/lobby/level';
import { createConnection, type SocketLike } from '../common/connection';
import type { KeypadKey } from './keypad';
import {
  applyMessage,
  applyStatus,
  chooseElf,
  chooseGame,
  chooseLevel,
  closeCloseUp,
  hideToast,
  initialPhoneModel,
  move,
  nextRoom,
  playAgain,
  playHere,
  pressAction,
  pressKey,
  pressMagnifier,
  setReady,
  start,
  submit,
  typeCode,
  typeName,
  type PhoneModel,
  type PhoneStep,
} from './phoneModel';
import type { SeatStorage } from './seatStorage';

/** How long a message stays on the screen: long enough to look down from the TV and read it. */
const TOAST_MS = 4000;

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
  /** The host, before Start. */
  chooseLevel(level: Level): void;
  /** The host, before Start: `true` = the saved game, `false` = a new one. */
  chooseGame(playOn: boolean): void;
  start(): void;
  /** The host, after a room that is not the last one. */
  nextRoom(): void;
  /** The host, after the last room. */
  playAgain(): void;
  move(dir: Direction): void;
  pressAction(): void;
  pressMagnifier(): void;
  closeCloseUp(): void;
  pressKey(key: KeypadKey): void;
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

  let hiding: ReturnType<typeof setTimeout> | undefined;

  /** From now on the other pages of this browser do not ask for the seat by themselves. */
  const claimSeat = ({ token, code }: PhoneModel): void => {
    if (token !== null) seats.save({ token, room: code });
  };
  const update = (next: PhoneModel): void => {
    if (next.token !== model.token) {
      if (next.token !== null) claimSeat(next);
      else if (model.token !== null) seats.forget(model.token);
    }
    if (next.toast !== model.toast) {
      clearTimeout(hiding);
      if (next.toast !== null) hiding = setTimeout(() => update(hideToast(model)), TOAST_MS);
    }
    model = next;
    options.onChange(model);
  };
  const take = (step: PhoneStep): void => {
    update(step.model);
    if (step.send !== null) connection.send(step.send);
  };

  // The newest page gets the seat.
  claimSeat(model);
  const connection = createConnection({
    url: options.url,
    createSocket: options.createSocket,
    onStatus: (status) => take(applyStatus(model, status, seats.isWithAnotherPage(model.code))),
    onMessage: (msg) => update(applyMessage(model, msg)),
  });

  return {
    typeName: (name) => update(typeName(model, name)),
    typeCode: (code) => update(typeCode(model, code)),
    submit: () => take(submit(model)),
    playHere: () => {
      const step = playHere(model, seats.read());
      if (step.send !== null) claimSeat(step.model);
      take(step);
    },
    chooseElf: (elf) => take(chooseElf(model, elf)),
    setReady: (ready) => take(setReady(model, ready)),
    chooseLevel: (level) => take(chooseLevel(model, level)),
    chooseGame: (playOn) => take(chooseGame(model, playOn)),
    start: () => take(start(model)),
    nextRoom: () => take(nextRoom(model)),
    playAgain: () => take(playAgain(model)),
    move: (dir) => take(move(model, dir)),
    pressAction: () => take(pressAction(model)),
    pressMagnifier: () => take(pressMagnifier(model)),
    closeCloseUp: () => take(closeCloseUp(model)),
    pressKey: (key) => take(pressKey(model, key)),
    networkGone: () => connection.drop(),
    networkBack: () => connection.renew(),
    close: () => {
      clearTimeout(hiding);
      connection.close();
    },
  };
}
