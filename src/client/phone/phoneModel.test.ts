import { describe, expect, it } from 'vitest';
import type { ErrorCode, ServerMessage } from '../../shared/protocol';
import {
  applyMessage,
  applyStatus,
  canSubmit,
  initialPhoneModel,
  submit,
  typeCode,
  typeName,
  type PhoneModel,
} from './phoneModel';

const welcome = (name: string): ServerMessage => ({ v: 0, t: 'welcome', playerId: 'p1', name });
const error = (code: ErrorCode): ServerMessage => ({ v: 0, t: 'error', code, message: 'technical text' });

const connected = (search = '?room=MROZ'): PhoneModel =>
  applyStatus(initialPhoneModel(search), 'connected').model;
const ready = (): PhoneModel => typeName(connected(), 'Ola');
const joining = (): PhoneModel => submit(ready()).model;
const joined = (finalName = 'Ola'): PhoneModel => applyMessage(joining(), welcome(finalName));

describe('the code from the address', () => {
  it('is used without asking for it', () => {
    expect(initialPhoneModel('?room=MROZ')).toEqual({
      status: 'connecting',
      name: '',
      code: 'MROZ',
      askCode: false,
      joining: false,
      joinedName: null,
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
    expect(first.send).toEqual({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' });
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
  it('welcome shows the final name and keeps the typed one', () => {
    expect(joined('Ola 2')).toMatchObject({ joinedName: 'Ola 2', name: 'Ola', joining: false });
  });

  it('wrongRoom asks for the code and keeps the name', () => {
    const model = applyMessage(joining(), error('wrongRoom'));
    expect(model).toMatchObject({ askCode: true, code: '', name: 'Ola', error: 'wrongRoom', joining: false });
    expect(typeCode(model, 'ZIMA')).toMatchObject({ code: 'ZIMA', error: null });
  });

  it.each<ErrorCode>(['roomFull', 'badMessage', 'badName'])(
    '%s leaves the form ready to try again',
    (code) => {
      const model = applyMessage(joining(), error(code));
      expect(model).toMatchObject({ error: code, joinedName: null, askCode: false });
      expect(canSubmit(model)).toBe(true);
      expect(typeName(model, 'Ala').error).toBeNull();
    },
  );

  it('alreadyJoined changes nothing on the waiting screen', () => {
    expect(applyMessage(joined(), error('alreadyJoined'))).toEqual(joined());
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

  it('keeps the waiting screen and joins again under the typed name', () => {
    const dropped = applyStatus(joined('Ola 2'), 'disconnected');
    expect(dropped.model.joinedName).toBe('Ola 2');
    const back = applyStatus(dropped.model, 'connected');
    expect(back.send).toEqual({ v: 0, t: 'join', room: 'MROZ', name: 'Ola' });
    expect(back.model).toMatchObject({ joinedName: 'Ola 2', joining: true });
    expect(applyMessage(back.model, welcome('Ola')).joinedName).toBe('Ola');
  });

  it('goes back to the form when the rejoin is refused', () => {
    const back = applyStatus(applyStatus(joined(), 'disconnected').model, 'connected').model;
    expect(applyMessage(back, error('wrongRoom'))).toMatchObject({
      joinedName: null,
      askCode: true,
      name: 'Ola',
      error: 'wrongRoom',
    });
    expect(applyMessage(back, error('roomFull'))).toMatchObject({ joinedName: null, error: 'roomFull' });
  });

  it('sends nothing when the phone has not joined before', () => {
    expect(applyStatus(initialPhoneModel('?room=MROZ'), 'connected').send).toBeNull();
  });
});
