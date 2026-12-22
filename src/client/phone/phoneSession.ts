import { FILM_MS } from '../../shared/game/film';
import type { Direction } from '../../shared/grid/direction';
import type { ElfId } from '../../shared/lobby/elves';
import type { Level } from '../../shared/lobby/level';
import { createConnection, type SocketLike } from '../common/connection';
import { createArrowWalk } from './arrowWalk';
import type { KeypadKey } from './keypad';
import {
  applyMessage,
  applyStatus,
  canWalk,
  chooseElf,
  chooseGame,
  chooseLevel,
  closeCloseUp,
  endFilm,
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
import { VIBRATION_GAP_MS, VIBRATION_MS, isPrivateNews } from './vibration';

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
  /** A short buzz when something only for this player appears; left out = the phone cannot vibrate. */
  vibrate?: (ms: number) => void;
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
  /** Exactly one step, also for a click without a pointer; ends a walk. */
  move(dir: Direction): void;
  /** A finger or a key on an arrow: one step at once, and more while it is held. `holder` names the finger or key. */
  pressArrow(dir: Direction, holder: string): void;
  /** Ends the walk only when `holder` started it. */
  releaseArrow(holder: string): void;
  /** The page is hidden or has lost the focus. */
  stopWalk(): void;
  /** Ends a walk first: the player means the place where the elf is now. */
  pressAction(): void;
  /** Ends a walk first, as Action does. */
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
  let filming: ReturnType<typeof setTimeout> | undefined;
  let lastBuzz = -Infinity;

  /** At most one in 300 ms; nothing about it goes to the server. */
  const buzz = (): void => {
    const now = Date.now();
    if (now - lastBuzz < VIBRATION_GAP_MS) return;
    lastBuzz = now;
    options.vibrate?.(VIBRATION_MS);
  };

  /** From now on the other pages of this browser do not ask for the seat by themselves. */
  const claimSeat = ({ token, code }: PhoneModel): void => {
    if (token !== null) seats.save({ token, room: code });
  };
  const update = (next: PhoneModel): void => {
    if (next.token !== model.token) {
      if (next.token !== null) claimSeat(next);
      else if (model.token !== null) seats.forget(model.token);
    }
    if (isPrivateNews(model, next)) buzz();
    if (next.toast !== model.toast) {
      clearTimeout(hiding);
      if (next.toast !== null) hiding = setTimeout(() => update(hideToast(model)), TOAST_MS);
    }
    if (next.filmPlaying !== model.filmPlaying) {
      clearTimeout(filming);
      if (next.filmPlaying) filming = setTimeout(() => update(endFilm(model)), FILM_MS);
    }
    model = next;
    if (!canWalk(model)) walk.end();
    options.onChange(model);
  };
  const take = (step: PhoneStep): void => {
    update(step.model);
    if (step.send !== null) connection.send(step.send);
  };

  // Before the connection: its first status already comes through `update`.
  const walk = createArrowWalk((dir) => take(move(model, dir)));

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
    move: (dir) => {
      walk.end();
      take(move(model, dir));
    },
    pressArrow: (dir, holder) => walk.press(dir, holder),
    releaseArrow: (holder) => walk.release(holder),
    stopWalk: () => walk.end(),
    pressAction: () => {
      walk.end();
      take(pressAction(model));
    },
    pressMagnifier: () => {
      walk.end();
      take(pressMagnifier(model));
    },
    closeCloseUp: () => take(closeCloseUp(model)),
    pressKey: (key) => take(pressKey(model, key)),
    networkGone: () => connection.drop(),
    networkBack: () => connection.renew(),
    close: () => {
      walk.end();
      clearTimeout(hiding);
      clearTimeout(filming);
      connection.close();
    },
  };
}
