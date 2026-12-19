import { describe, expect, it } from 'vitest';
import type { PhoneView } from '../../shared/lobby/views';
import type { ErrorCode, ServerMessage } from '../../shared/protocol';
import {
  applyMessage,
  applyStatus,
  canAct,
  canSubmit,
  chooseElf,
  initialPhoneModel,
  move,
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
  applyStatus(initialPhoneModel(search), 'connected').model;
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
    expect(initialPhoneModel('?room=MROZ')).toEqual({
      status: 'connecting',
      name: '',
      code: 'MROZ',
      askCode: false,
      joining: false,
      token: null,
      joinedName: null,
      view: null,
      error: null,
    });
  });

  it.each(['', '?room=', '?room=%20', '?other=1'])('is asked for when the address has %j', (search) => {
    expect(initialPhoneModel(search)).toMatchObject({ code: '', askCode: true });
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
    ['connecting', typeName(initialPhoneModel('?room=MROZ'), 'Ola')],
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
    for (const screen of ['chooseElf', 'lobby', 'pad'] as const) {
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
    expect(applyStatus(initialPhoneModel('?room=MROZ'), 'connected').send).toBeNull();
  });
});
