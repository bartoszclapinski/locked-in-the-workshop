import { describe, expect, it } from 'vitest';
import type { Toast } from '../../shared/game/gameState';
import type { PhoneView } from '../../shared/game/phoneView';
import type { ErrorCode, ServerMessage } from '../../shared/protocol';
import { EMPTY_ENTRY, type KeypadKey } from './keypad';
import {
  applyMessage,
  applyStatus,
  canAct,
  canSubmit,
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
  screenOf,
  setReady,
  start,
  submit,
  typeCode,
  typeName,
  type PhoneModel,
} from './phoneModel';

const TOKEN = 'secret-of-ola';
const welcome = (name: string, sessionToken = TOKEN): ServerMessage => ({
  v: 0,
  t: 'welcome',
  playerId: 'p1',
  name,
  sessionToken,
});
const error = (code: ErrorCode): ServerMessage => ({ v: 0, t: 'error', code, message: 'technical text' });

const connected = (search = '?room=MROZ'): PhoneModel =>
  applyStatus(initialPhoneModel(search, null), 'connected').model;
const ready = (): PhoneModel => typeName(connected(), 'Ola');
const joining = (): PhoneModel => submit(ready()).model;
const welcomed = (finalName = 'Ola'): PhoneModel => applyMessage(joining(), welcome(finalName));

const view: PhoneView = {
  screen: 'chooseElf',
  elf: null,
  takenElves: [],
  isHost: true,
  hostName: 'Ola',
  canStart: false,
  waitingFor: ['Ola'],
  level: 'normal',
  toast: null,
  nearby: null,
  closeUp: null,
  plate: null,
  carrying: null,
  itemHere: null,
  action: 'use',
  hasNextRoom: false,
};
/** The automatic `join` of a phone that had joined. */
const joinAgain = { v: 0, t: 'join', room: 'MROZ', name: 'Ola', sessionToken: TOKEN };
const phoneView = (changes: Partial<PhoneView> = {}): ServerMessage => ({
  v: 0,
  t: 'phoneView',
  ...view,
  ...changes,
});
const joined = (finalName = 'Ola'): PhoneModel => applyMessage(welcomed(finalName), phoneView());
/** Joined, then lost the connection and got it back; the new `join` has no answer yet. */
const rejoining = (model = joined()): PhoneModel =>
  applyStatus(applyStatus(model, 'disconnected').model, 'connected').model;

describe('the code from the address', () => {
  it('is used without asking for it', () => {
    expect(initialPhoneModel('?room=MROZ', null)).toEqual({
      status: 'connecting',
      name: '',
      code: 'MROZ',
      askCode: false,
      joining: false,
      token: null,
      cover: null,
      joinedName: null,
      view: null,
      toast: null,
      entry: EMPTY_ENTRY,
      filmPlaying: false,
      error: null,
    });
  });

  it.each(['', '?room=', '?room=%20', '?other=1'])('is asked for when the address has %j', (search) => {
    expect(initialPhoneModel(search, null)).toMatchObject({ code: '', askCode: true });
  });
});

describe('submitting', () => {
  it('sends the join once and waits for the answer', () => {
    const first = submit(ready());
    expect(first.send).toStrictEqual({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' });
    expect(first.model.joining).toBe(true);
    expect(submit(first.model)).toEqual({ model: first.model, send: null });
  });

  it.each([
    ['connecting', typeName(initialPhoneModel('?room=MROZ', null), 'Ola')],
    ['disconnected', applyStatus(ready(), 'disconnected').model],
    ['without a name', connected()],
    ['with a blank name', typeName(connected(), '   ')],
    ['with a name of 13 letters', typeName(connected(), 'a'.repeat(13))],
    ['without a code', typeName(connected(''), 'Ola')],
    ['with a blank code', typeCode(typeName(connected(''), 'Ola'), ' ')],
    ['already joined', joined()],
  ])('is not possible %s', (_case, model) => {
    expect(canSubmit(model)).toBe(false);
    expect(submit(model).send).toBeNull();
  });

  it('takes a typed code in any form', () => {
    const model = typeCode(typeName(connected(''), 'Ola'), ' mróz ');
    expect(canSubmit(model)).toBe(true);
    expect(submit(model).send).toMatchObject({ room: ' mróz ' });
  });
});

describe('the answer', () => {
  it('welcome keeps the form until the first phoneView', () => {
    const model = welcomed('Ola 2');
    expect(model).toMatchObject({ joinedName: 'Ola 2', name: 'Ola', joining: true, view: null });
    expect(screenOf(model)).toBe('form');
    expect(canSubmit(model)).toBe(false);
    expect(canAct(model)).toBe(false);
  });

  it('phoneView opens its screen', () => {
    expect(joined('Ola 2')).toMatchObject({ joinedName: 'Ola 2', name: 'Ola', joining: false, view });
    for (const screen of ['chooseElf', 'lobby', 'pad', 'done', 'onTheWay'] as const) {
      const model = applyMessage(joined(), phoneView({ screen }));
      expect(screenOf(model)).toBe(screen);
      expect(canAct(model)).toBe(true);
    }
  });

  it('wrongRoom asks for the code and keeps the name', () => {
    const model = applyMessage(joining(), error('wrongRoom'));
    expect(model).toMatchObject({ askCode: true, code: '', name: 'Ola', error: 'wrongRoom', joining: false });
    expect(typeCode(model, 'ZIMA')).toMatchObject({ code: 'ZIMA', error: null });
  });

  it.each<ErrorCode>(['roomFull', 'badMessage', 'badName', 'gameStarted'])(
    '%s leaves the form ready to try again',
    (code) => {
      const model = applyMessage(joining(), error(code));
      expect(model).toMatchObject({ error: code, joinedName: null, askCode: false, name: 'Ola' });
      expect(screenOf(model)).toBe('form');
      expect(canSubmit(model)).toBe(true);
      expect(typeName(model, 'Ala').error).toBeNull();
    },
  );

  it.each<ErrorCode>(['alreadyJoined', 'cannotStart', 'notAllowed', 'gameStarted', 'badMessage'])(
    '%s changes nothing after joining',
    (code) => {
      const model = joined();
      expect(applyMessage(model, error(code))).toBe(model);
    },
  );
});

describe('requests in the lobby', () => {
  it('are sent and change nothing until the server answers', () => {
    const model = joined();
    expect(chooseElf(model, 'tiny')).toEqual({ model, send: { v: 0, t: 'chooseElf', elf: 'tiny' } });
    expect(setReady(model, true)).toEqual({ model, send: { v: 0, t: 'ready', ready: true } });
    expect(setReady(model, false)).toEqual({ model, send: { v: 0, t: 'ready', ready: false } });
    expect(start(model)).toEqual({ model, send: { v: 0, t: 'start' } });
  });

  it('include the own elf again, because the last of quick taps must win', () => {
    const model = applyMessage(joined(), phoneView({ elf: 'tiny' }));
    expect(chooseElf(model, 'tiny').send).toMatchObject({ elf: 'tiny' });
  });

  it.each([
    ['on the form', ready()],
    ['before the first view', welcomed()],
    ['while disconnected', applyStatus(joined(), 'disconnected').model],
    ['while joining again', rejoining()],
    ['between welcome and the view of the rejoin', applyMessage(rejoining(), welcome('Ola'))],
  ])('are not sent %s', (_case, model) => {
    expect(canAct(model)).toBe(false);
    for (const step of [chooseElf(model, 'tiny'), setReady(model, true), start(model)]) {
      expect(step).toEqual({ model, send: null });
    }
  });

  it('elfTaken is explained until the next tap', () => {
    const refused = applyMessage(joined(), error('elfTaken'));
    expect(refused).toMatchObject({ error: 'elfTaken', joinedName: 'Ola', view });
    const later = applyMessage(refused, phoneView({ takenElves: [{ elf: 'tiny', name: 'Kuba' }] }));
    expect(later.error).toBe('elfTaken');
    expect(chooseElf(later, 'keenEar').model.error).toBeNull();
    expect(setReady(later, true).model.error).toBeNull();
  });
});

describe('the level', () => {
  const host = (changes: Partial<PhoneView> = {}): PhoneModel =>
    applyMessage(joined(), phoneView({ screen: 'lobby', elf: 'tiny', ...changes }));

  it.each(['easy', 'normal', 'hard'] as const)('%s is sent, and the server decides', (level) => {
    expect(chooseLevel(host(), level)).toEqual({ model: host(), send: { v: 0, t: 'chooseLevel', level } });
  });

  it('is sent also when it is already marked, because the last of quick taps must win', () => {
    expect(chooseLevel(host({ level: 'hard' }), 'hard').send).toEqual({
      ...{ v: 0, t: 'chooseLevel', level: 'hard' },
    });
  });

  it('tapped without a connection is not sent, also not later', () => {
    const { model, send } = chooseLevel(applyStatus(host(), 'disconnected').model, 'hard');
    expect(send).toBeNull();
    expect(applyStatus(model, 'connected').send).toEqual(joinAgain);
    expect(chooseLevel(rejoining(host()), 'hard').send).toBeNull();
  });
});

describe('the saved game', () => {
  const nextRoom = { pl: 'Kotłownia', en: 'Boiler Room' };
  const host = (): PhoneModel =>
    applyMessage(
      joined(),
      phoneView({ screen: 'lobby', elf: 'tiny', savedGame: { nextRoom, playOn: true } }),
    );

  it.each([true, false])('is played on or not (%j): it is sent, also when it is marked already', (playOn) => {
    expect(chooseGame(host(), playOn)).toEqual({
      ...{ model: host(), send: { v: 0, t: 'chooseGame', playOn } },
    });
  });

  it('chosen without a connection is not sent, also not later', () => {
    const { model, send } = chooseGame(applyStatus(host(), 'disconnected').model, false);
    expect(send).toBeNull();
    expect(applyStatus(model, 'connected').send).toEqual(joinAgain);
    expect(chooseGame(rejoining(host()), false).send).toBeNull();
  });
});

describe('Action', () => {
  const onPad = (): PhoneModel => applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }));

  it('is sent from the pad and changes nothing', () => {
    const model = onPad();
    expect(pressAction(model)).toEqual({ model, send: { v: 0, t: 'action' } });
  });

  it.each([
    ['on the form', ready()],
    ['on the choice', joined()],
    ['on the waiting screen', applyMessage(joined(), phoneView({ screen: 'lobby', elf: 'tiny' }))],
    ['while disconnected', applyStatus(onPad(), 'disconnected').model],
    ['while joining again', rejoining(onPad())],
    ['on a replaced page', applyMessage(onPad(), error('replaced'))],
  ])('is not sent %s', (_case, model) => {
    expect(pressAction(model)).toEqual({ model, send: null });
  });
});

describe('the Magnifier', () => {
  const text = { pl: 'Stół', en: 'Table' };
  const lines = [{ text, crossedOut: false }];
  const closeUp = {
    look: 'table',
    open: false,
    title: text,
    lines,
    digit: null,
    helper: null,
    keypad: null,
  } as const;
  const onPad = (open: PhoneView['closeUp'] = null): PhoneModel =>
    applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny', nearby: text, closeUp: open }));
  const looking = onPad(closeUp);

  it('opens a close-up, and with one open closes it', () => {
    expect(pressMagnifier(onPad())).toEqual({ model: onPad(), send: { v: 0, t: 'inspect' } });
    expect(pressMagnifier(looking)).toEqual({ model: looking, send: { v: 0, t: 'closePanel' } });
  });

  it('pressed twice before the answer asks to open twice, so the close-up is open', () => {
    const once = pressMagnifier(onPad());
    expect(pressMagnifier(once.model).send).toEqual({ v: 0, t: 'inspect' });
  });

  it('can be closed in another way, but only when a close-up is open', () => {
    expect(closeCloseUp(looking)).toEqual({ model: looking, send: { v: 0, t: 'closePanel' } });
    expect(closeCloseUp(onPad())).toEqual({ model: onPad(), send: null });
  });

  it.each([
    ['on the form', ready()],
    ['on the choice', joined()],
    ['on the waiting screen', applyMessage(joined(), phoneView({ screen: 'lobby', elf: 'tiny' }))],
    ['while disconnected', applyStatus(looking, 'disconnected').model],
    ['while joining again', rejoining(looking)],
    ['on a replaced page', applyMessage(looking, error('replaced'))],
  ])('sends nothing %s', (_case, model) => {
    expect(pressMagnifier(model)).toEqual({ model, send: null });
    expect(closeCloseUp(model)).toEqual({ model, send: null });
  });
});

describe('the keypad', () => {
  const text = { pl: 'Sejf', en: 'Safe' };
  const closeUp = { look: 'safe', open: false, title: text, lines: [], digit: null, helper: null } as const;
  const at = (wrongCodes: number, from = joined()): PhoneModel =>
    applyMessage(
      from,
      phoneView({
        screen: 'pad',
        elf: 'tiny',
        nearby: text,
        closeUp: { ...closeUp, keypad: { length: 4, wrongCodes } },
      }),
    );
  const press = (model: PhoneModel, ...keys: KeypadKey[]): PhoneModel =>
    keys.reduce((last, key) => pressKey(last, key).model, model);
  const typed = (digits: string) => ({ digits, isWrong: false });

  it('is a screen of its own, only with a keypad and only on the pad', () => {
    expect(screenOf(at(0))).toBe('keypad');
    const opened = { ...closeUp, open: true, keypad: null };
    expect(screenOf(applyMessage(at(0), phoneView({ screen: 'pad', closeUp: opened })))).toBe('pad');
    expect(screenOf(applyMessage(at(0), phoneView({ screen: 'done' })))).toBe('done');
    expect(screenOf(applyMessage(at(0), error('replaced')))).toBe('replaced');
  });

  it('collects digits and sends them once with OK', () => {
    const filled = press(at(0), '4', '7', '1', '9');
    expect(filled.entry).toEqual(typed('4719'));
    const sent = pressKey(filled, 'ok');
    expect(sent.send).toStrictEqual({ v: 0, t: 'keypad', digits: '4719' });
    expect(sent.model.entry).toEqual(EMPTY_ENTRY);
    expect(pressKey(sent.model, 'ok').send).toBeNull();
    for (const key of ['1', 'clear', 'ok'] as const) expect(pressKey(at(0), key).send).toBeNull();
  });

  it('keeps the digits when a view brings the same keypad, and empties them after a wrong code', () => {
    const model = press(at(1), '4', '7');
    expect(at(1, model).entry).toEqual(typed('47'));
    expect(at(2, model).entry).toEqual({ digits: '', isWrong: true });
  });

  it('is empty after it was closed and opened again', () => {
    const closed = applyMessage(press(at(1), '4', '7'), phoneView({ screen: 'pad' }));
    expect(closed.entry).toEqual(EMPTY_ENTRY);
    expect(at(1, closed).entry).toEqual(EMPTY_ENTRY);
  });

  it('can be closed, but not with Action or the Magnifier, and the elf does not walk', () => {
    const model = press(at(0), '4');
    expect(closeCloseUp(model)).toEqual({ model, send: { v: 0, t: 'closePanel' } });
    for (const step of [move(model, 'ne'), pressAction(model), pressMagnifier(model)]) {
      expect(step).toEqual({ model, send: null });
    }
  });

  it('does nothing without a connection or while joining again, and is empty then', () => {
    const model = press(at(0), '4', '7', '1', '9');
    for (const away of [applyStatus(model, 'disconnected').model, rejoining(model)]) {
      expect(screenOf(away)).toBe('keypad');
      expect(away.entry).toEqual(EMPTY_ENTRY);
      for (const key of ['1', 'clear', 'ok'] as const) {
        expect(pressKey(away, key)).toEqual({ model: away, send: null });
      }
    }
    const back = applyMessage(applyMessage(rejoining(model), welcome('Ola')), phoneView({ screen: 'pad' }));
    expect(screenOf(back)).toBe('pad');
  });

  it('is empty on a replaced page and after a refused return', () => {
    const model = press(at(0), '4');
    expect(applyMessage(model, error('replaced')).entry).toEqual(EMPTY_ENTRY);
    expect(applyMessage(rejoining(model), error('gameStarted')).entry).toEqual(EMPTY_ENTRY);
  });

  it.each([
    ['on the form', ready()],
    ['on the pad', applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }))],
    ['on the end screen', applyMessage(joined(), phoneView({ screen: 'done', elf: 'tiny' }))],
  ])('does nothing %s', (_case, model) => {
    for (const key of ['1', 'clear', 'ok'] as const) {
      expect(pressKey(model, key)).toEqual({ model, send: null });
    }
  });
});

describe.each([
  { what: 'playing again', ask: playAgain, t: 'playAgain', hasNextRoom: false },
  { what: 'going on', ask: nextRoom, t: 'nextRoom', hasNextRoom: true },
])('$what', ({ ask, t, hasNextRoom }) => {
  const over = (isHost: boolean, isThere = hasNextRoom): PhoneModel =>
    applyMessage(joined(), phoneView({ screen: 'done', elf: 'tiny', isHost, hasNextRoom: isThere }));

  it('is asked for by the host after the end', () => {
    expect(ask(over(true))).toEqual({ model: over(true), send: { v: 0, t } });
  });

  it.each([
    ['by another player', over(false)],
    ['after a room where the host can only do the other thing', over(true, !hasNextRoom)],
    ['on the pad', applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }))],
    ['on the waiting screen', applyMessage(joined(), phoneView({ screen: 'lobby', elf: 'tiny' }))],
    ['on the form', ready()],
    ['while disconnected', applyStatus(over(true), 'disconnected').model],
    ['while joining again', rejoining(over(true))],
  ])('is not possible %s', (_case, model) => {
    expect(ask(model)).toEqual({ model, send: null });
  });

  it('is not disturbed by the refusal of a second tap', () => {
    const model = applyMessage(over(true), phoneView({ screen: 'pad', elf: 'tiny' }));
    expect(applyMessage(model, error('notAllowed'))).toEqual(model);
  });
});

describe('the film on the TV after the last room', () => {
  const pad = phoneView({ screen: 'pad', elf: 'tiny' });
  const end = (changes: Partial<PhoneView> = {}): ServerMessage =>
    phoneView({ screen: 'done', elf: 'tiny', film: true, ...changes });
  const onPad = applyMessage(joined(), pad);
  const film = applyMessage(onPad, end());

  it('plays when the end comes to a phone that was in the game', () => {
    expect(onPad.filmPlaying).toBe(false);
    expect(film.filmPlaying).toBe(true);
    const walking = applyMessage(joined(), phoneView({ screen: 'onTheWay', elf: 'tiny' }));
    expect(applyMessage(walking, end()).filmPlaying).toBe(true);
  });

  it('does not play on a new page, on a phone that had no elf, and after a room without a film', () => {
    expect(applyMessage(welcomed(), end()).filmPlaying).toBe(false);
    expect(applyMessage(joined(), end()).filmPlaying).toBe(false);
    expect(applyMessage(onPad, phoneView({ screen: 'done', elf: 'tiny' })).filmPlaying).toBe(false);
  });

  it('goes on when the view comes again, with another host or after a lost connection', () => {
    expect(applyMessage(film, end()).filmPlaying).toBe(true);
    expect(applyMessage(film, end({ isHost: false, hostName: 'Kuba' })).filmPlaying).toBe(true);
    const lost = applyStatus(film, 'disconnected').model;
    expect(lost.filmPlaying).toBe(true);
    expect(applyMessage(rejoining(film), end()).filmPlaying).toBe(true);
  });

  it('is over once and for all until the next end', () => {
    const over = endFilm(film);
    expect(over).toEqual({ ...film, filmPlaying: false });
    expect(applyMessage(over, end()).filmPlaying).toBe(false);
    const inLobby = applyMessage(film, phoneView({ screen: 'chooseElf', elf: 'tiny' }));
    expect(inLobby.filmPlaying).toBe(false);
    expect(applyMessage(applyMessage(inLobby, pad), end()).filmPlaying).toBe(true);
  });

  it('is forgotten on a replaced page and after a refused return', () => {
    expect(applyMessage(film, error('replaced')).filmPlaying).toBe(false);
    expect(applyMessage(rejoining(film), error('gameStarted')).filmPlaying).toBe(false);
  });

  it('keeps the host from playing again until it is over', () => {
    expect(playAgain(film)).toEqual({ model: film, send: null });
    expect(playAgain(endFilm(film)).send).toEqual({ v: 0, t: 'playAgain' });
  });
});

describe('the walk to the next room', () => {
  const walking = applyMessage(joined(), phoneView({ screen: 'onTheWay', elf: 'tiny', isHost: true }));

  it('sends nothing, whatever is pressed', () => {
    const presses = [
      nextRoom,
      playAgain,
      pressAction,
      pressMagnifier,
      closeCloseUp,
      (model: PhoneModel) => move(model, 'ne'),
      (model: PhoneModel) => pressKey(model, 'ok'),
    ];
    for (const press of presses) expect(press(walking)).toEqual({ model: walking, send: null });
  });

  it('does not show the refusal of a second tap', () => {
    const refused = applyMessage(walking, error('notAllowed'));
    expect(refused).toMatchObject({ error: null, toast: null });
    expect(screenOf(refused)).toBe('onTheWay');
  });
});

describe('a message', () => {
  const first = { number: 1, text: 'nothingHere' } as const;
  const onPad = (toast: Toast | null, model = joined()): PhoneModel =>
    applyMessage(model, phoneView({ screen: 'pad', elf: 'tiny', toast }));

  it('of the next room is shown, also with the number of the last one before it', () => {
    const over = applyMessage(onPad(first), phoneView({ screen: 'done', elf: 'tiny', hasNextRoom: true }));
    expect(over.toast).toBeNull();
    const inNextRoom = onPad(null, over);
    expect(inNextRoom.toast).toBeNull();
    expect(onPad(first, inNextRoom).toast).toEqual(first);
    expect(onPad(first, over).toast).toEqual(first);
  });

  it('is shown when it comes, and replaced by one with another number', () => {
    expect(onPad(first).toast).toEqual(first);
    const second = { ...first, number: 2 };
    expect(onPad(second, onPad(first)).toast).toEqual(second);
  });

  it('stays the same object when a view brings it again', () => {
    const shown = onPad(first);
    expect(onPad({ ...first }, shown).toast).toBe(shown.toast);
  });

  it('does not come back after it was hidden', () => {
    const hidden = hideToast(onPad(first));
    expect(hidden).toEqual({ ...onPad(first), toast: null });
    expect(onPad({ ...first }, hidden).toast).toBeNull();
    expect(onPad({ ...first, number: 2 }, hidden).toast).toEqual({ ...first, number: 2 });
  });

  it('is taken away by a view without one, and the next one may have the same number', () => {
    const cleared = onPad(null, onPad(first));
    expect(cleared.toast).toBeNull();
    expect(onPad(first, cleared).toast).toEqual(first);
  });

  it('is gone on a replaced page and after a refused return', () => {
    expect(applyMessage(onPad(first), error('replaced')).toast).toBeNull();
    expect(applyMessage(rejoining(onPad(first)), error('gameStarted')).toast).toBeNull();
  });
});

describe('a move', () => {
  const onPad = (): PhoneModel => applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }));

  it.each(['ne', 'se', 'sw', 'nw'] as const)('%s is sent from the pad and changes nothing', (dir) => {
    const model = onPad();
    expect(move(model, dir)).toEqual({ model, send: { v: 0, t: 'move', dir } });
  });

  it.each([
    ['on the form', ready()],
    ['on the choice', joined()],
    ['on the waiting screen', applyMessage(joined(), phoneView({ screen: 'lobby', elf: 'tiny' }))],
    ['while disconnected', applyStatus(onPad(), 'disconnected').model],
    ['while joining again', rejoining(onPad())],
  ])('is not sent %s', (_case, model) => {
    expect(move(model, 'ne')).toEqual({ model, send: null });
  });

  it('made without a connection is not sent later', () => {
    const pressed = move(applyStatus(onPad(), 'disconnected').model, 'ne').model;
    expect(applyStatus(pressed, 'connected').send).toEqual(joinAgain);
  });
});

describe('a lost connection', () => {
  it('unblocks the form while joining', () => {
    const dropped = applyStatus(joining(), 'disconnected').model;
    expect(dropped.joining).toBe(false);
    const back = applyStatus(dropped, 'connected');
    expect(back.send).toBeNull();
    expect(canSubmit(back.model)).toBe(true);
  });

  it('keeps the last view and joins again under the typed name', () => {
    const dropped = applyStatus(joined('Ola 2'), 'disconnected');
    expect(dropped.model).toMatchObject({ joinedName: 'Ola 2', view });
    expect(screenOf(dropped.model)).toBe('chooseElf');
    const back = applyStatus(dropped.model, 'connected');
    expect(back.send).toEqual(joinAgain);
    expect(back.model).toMatchObject({ joinedName: 'Ola 2', joining: true });
    expect(screenOf(back.model)).toBe('chooseElf');
    expect(applyMessage(back.model, welcome('Ola'))).toMatchObject({ joinedName: 'Ola', joining: true });
  });

  it('joins again with the newest token', () => {
    const second = applyMessage(rejoining(), welcome('Ola', 'newer'));
    expect(second.token).toBe('newer');
    const later = applyStatus(applyStatus(second, 'disconnected').model, 'connected');
    expect(later.send).toMatchObject({ t: 'join', sessionToken: 'newer' });
  });

  it.each<ErrorCode>(['wrongRoom', 'gameStarted', 'badName', 'roomFull', 'badMessage'])(
    'forgets the token when the rejoin is refused with %s',
    (code) => {
      const refused = applyMessage(rejoining(), error(code));
      expect(refused.token).toBeNull();
      const again = submit(typeCode(refused, 'MROZ'));
      expect(again.send).toStrictEqual({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' });
    },
  );

  it('goes back to the form when the rejoin is refused', () => {
    const back = rejoining();
    expect(applyMessage(back, error('wrongRoom'))).toMatchObject({
      joinedName: null,
      askCode: true,
      name: 'Ola',
      error: 'wrongRoom',
    });
    expect(applyMessage(back, error('roomFull'))).toMatchObject({ joinedName: null, error: 'roomFull' });
  });

  it('goes back to the form when the game has started in the meantime', () => {
    const playing = applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }));
    const refused = applyMessage(rejoining(playing), error('gameStarted'));
    expect(refused).toMatchObject({ joinedName: null, view: null, name: 'Ola', error: 'gameStarted' });
    expect(screenOf(refused)).toBe('form');
    expect(canSubmit(refused)).toBe(true);
  });

  it('sends nothing when the phone has not joined before', () => {
    expect(applyStatus(initialPhoneModel('?room=MROZ', null), 'connected').send).toBeNull();
  });
});

describe('a page that was just loaded', () => {
  const seat = { token: TOKEN, room: 'MROZ' };
  const opened = (search = '?room=MROZ'): PhoneModel => initialPhoneModel(search, seat);
  const asking = (search?: string): PhoneModel => applyStatus(opened(search), 'connected').model;

  it('asks for its seat as soon as it is connected, without a name', () => {
    expect(screenOf(opened())).toBe('returning');
    const { model, send } = applyStatus(opened(), 'connected');
    expect(send).toStrictEqual({ v: 0, t: 'join', room: 'MROZ', name: '', sessionToken: TOKEN });
    expect(model.joining).toBe(true);
    expect(screenOf(model)).toBe('returning');
    expect(canSubmit(model)).toBe(false);
    expect(canAct(model)).toBe(false);
  });

  it('shows no form before the first phoneView', () => {
    const answered = applyMessage(asking(), welcome('Ola'));
    expect(screenOf(answered)).toBe('returning');
    const back = applyMessage(answered, phoneView({ screen: 'pad', elf: 'tiny' }));
    expect(screenOf(back)).toBe('pad');
    expect(back).toMatchObject({ joinedName: 'Ola', cover: null, joining: false });
    expect(canAct(back)).toBe(true);
  });

  it('still returns after a connection lost on the way', () => {
    for (const model of [asking(), applyMessage(asking(), welcome('Ola'))]) {
      const dropped = applyStatus(model, 'disconnected').model;
      expect(screenOf(dropped)).toBe('returning');
      const again = applyStatus(dropped, 'connected');
      expect(again.send).toMatchObject({ t: 'join', sessionToken: TOKEN });
      expect(screenOf(again.model)).toBe('returning');
    }
  });

  it('uses the remembered code when the address has none', () => {
    const { send } = applyStatus(opened(''), 'connected');
    expect(send).toMatchObject({ room: 'MROZ', sessionToken: TOKEN });
    // The seat is gone: the form has the code that the server has just accepted.
    const form = applyMessage(asking(''), error('badName'));
    expect(form).toMatchObject({ code: 'MROZ', askCode: true, error: null });
  });

  it.each(['?room=mróz', '?room=%20Mroz%20'])('knows the same code written as %s', (search) => {
    expect(opened(search)).toMatchObject({ cover: 'returning', token: TOKEN });
  });

  it('does not use the token of another room', () => {
    const model = initialPhoneModel('?room=ZIMA', seat);
    expect(model).toEqual(initialPhoneModel('?room=ZIMA', null));
    expect(applyStatus(model, 'connected').send).toBeNull();
  });

  it('shows the ordinary form without an error when the seat is gone', () => {
    const model = applyMessage(asking(), error('badName'));
    expect(model).toMatchObject({ cover: null, token: null, error: null, askCode: false, code: 'MROZ' });
    expect(screenOf(model)).toBe('form');
    expect(submit(typeName(model, 'Ola')).send).toStrictEqual({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' });
  });

  it('asks for the code without an error when the room has another one', () => {
    const model = applyMessage(asking(), error('wrongRoom'));
    expect(model).toMatchObject({ cover: null, token: null, error: null, askCode: true, code: '' });
    expect(screenOf(model)).toBe('form');
  });

  it('explains that a game is on', () => {
    const model = applyMessage(asking(), error('gameStarted'));
    expect(model).toMatchObject({ cover: null, token: null, error: 'gameStarted' });
    expect(screenOf(model)).toBe('form');
  });
});

describe('a page whose seat was taken by a newer one', () => {
  const onPad = (): PhoneModel => applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }));
  const replaced = (model = onPad()): PhoneModel => applyMessage(model, error('replaced'));

  it('says so and can do nothing in the game', () => {
    const model = replaced();
    expect(screenOf(model)).toBe('replaced');
    expect(model).toMatchObject({ joinedName: null, view: null, token: TOKEN, joining: false, error: null });
    expect(canAct(model)).toBe(false);
    expect(canSubmit(model)).toBe(false);
    expect(move(model, 'ne').send).toBeNull();
  });

  it('steps back also while it is joining', () => {
    expect(screenOf(replaced(rejoining()))).toBe('replaced');
  });

  it('does not take the seat back when the connection comes back', () => {
    const dropped = applyStatus(replaced(), 'disconnected').model;
    const back = applyStatus(dropped, 'connected');
    expect(back.send).toBeNull();
    expect(screenOf(back.model)).toBe('replaced');
  });

  it('learns it from the storage when it was offline at that moment, and sends nothing', () => {
    const opened = initialPhoneModel('?room=MROZ', { token: TOKEN, room: 'MROZ' });
    for (const model of [onPad(), opened]) {
      const dropped = applyStatus(model, 'disconnected', true);
      expect(screenOf(dropped.model)).toBe(screenOf(model));
      const back = applyStatus(dropped.model, 'connected', true);
      expect(back.send).toBeNull();
      expect(back.model).toEqual({ ...replaced(model), status: 'connected' });
    }
  });

  it('does not bother a page without a seat', () => {
    const form = applyStatus(typeName(initialPhoneModel('?room=MROZ', null), 'Ola'), 'connected', true);
    expect(form.send).toBeNull();
    expect(screenOf(form.model)).toBe('form');
  });

  it('ignores the answer to a late move', () => {
    const model = replaced();
    expect(applyMessage(model, error('notAllowed'))).toBe(model);
  });

  it('takes the seat back after a tap', () => {
    const { model, send } = playHere(replaced(), null);
    expect(send).toEqual(joinAgain);
    expect(screenOf(model)).toBe('returning');
    expect(playHere(model, null)).toEqual({ model, send: null });
    const back = applyMessage(applyMessage(model, welcome('Ola')), phoneView({ screen: 'pad', elf: 'tiny' }));
    expect(screenOf(back)).toBe('pad');
  });

  it('takes the seat that the newer page has got in the meantime', () => {
    const newer = playHere(replaced(), { token: 'newer', room: 'mróz' });
    expect(newer.send).toEqual({ ...joinAgain, sessionToken: 'newer' });
    expect(newer.model.token).toBe('newer');
    expect(playHere(replaced(), { token: 'newer', room: 'ZIMA' }).send).toEqual(joinAgain);
  });

  it.each([
    ['without a connection', applyStatus(replaced(), 'disconnected').model],
    ['when it has the seat', onPad()],
    ['on the form', ready()],
  ])('"play here" does nothing %s', (_case, model) => {
    expect(playHere(model, null)).toEqual({ model, send: null });
  });
});

describe('a walk', () => {
  const onPad = (): PhoneModel => applyMessage(joined(), phoneView({ screen: 'pad', elf: 'tiny' }));
  const keypad = { length: 2, wrongCodes: 0 };
  const text = { pl: 'Sejf.', en: 'Safe.' };
  const closeUp = {
    look: 'safe',
    open: false,
    title: text,
    lines: [],
    digit: null,
    helper: null,
    keypad,
  } as const;

  it('is possible on the pad of a joined, connected phone', () => {
    expect(canWalk(onPad())).toBe(true);
  });

  it.each([
    ['on the keypad', applyMessage(onPad(), phoneView({ screen: 'pad', elf: 'tiny', closeUp }))],
    ['at the end of the room', applyMessage(onPad(), phoneView({ screen: 'done', elf: 'tiny' }))],
    ['on the way to the next room', applyMessage(onPad(), phoneView({ screen: 'onTheWay', elf: 'tiny' }))],
    ['in the lobby', applyMessage(onPad(), phoneView({ screen: 'lobby', elf: 'tiny' }))],
    ['on the choice', joined()],
    ['while returning', initialPhoneModel('?room=MROZ', { token: TOKEN, room: 'MROZ' })],
    ['when replaced', applyMessage(onPad(), error('replaced'))],
    ['on the form', ready()],
    ['while disconnected', applyStatus(onPad(), 'disconnected').model],
    ['while connecting', { ...onPad(), status: 'connecting' as const }],
    ['while joining again', rejoining(onPad())],
  ])('is not possible %s', (_case, model) => {
    expect(canWalk(model)).toBe(false);
  });
});
