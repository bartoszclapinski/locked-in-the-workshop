import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  parseServerMessage,
  type PhoneMessage,
  type ServerMessage,
} from './protocol';

describe('parsePhoneMessage', () => {
  it('accepts a valid ping', () => {
    expect(parsePhoneMessage('{"v":0,"t":"ping","id":1}')).toEqual({
      ok: true,
      msg: { v: 0, t: 'ping', id: 1 },
    });
  });

  it('accepts id 0 and ignores extra fields', () => {
    expect(parsePhoneMessage('{"v":0,"t":"ping","id":0,"extra":true}')).toEqual({
      ok: true,
      msg: { v: 0, t: 'ping', id: 0 },
    });
  });

  it('accepts a join and drops extra fields', () => {
    expect(parsePhoneMessage('{"v":0,"t":"join","room":"mroz","name":"Ola","isHost":true}')).toEqual({
      ok: true,
      msg: { v: 0, t: 'join', room: 'mroz', name: 'Ola' },
    });
  });

  it('accepts an empty name, which is a bad name and not a bad message', () => {
    expect(parsePhoneMessage('{"v":0,"t":"join","room":"","name":""}').ok).toBe(true);
  });

  it.each([
    ['a join without a room', '{"v":0,"t":"join","name":"Ola"}'],
    ['a join without a name', '{"v":0,"t":"join","room":"MROZ"}'],
    ['a join with a number as the room', '{"v":0,"t":"join","room":5,"name":"Ola"}'],
    ['a join with a number as the name', '{"v":0,"t":"join","room":"MROZ","name":5}'],
    ['not JSON', 'not json'],
    ['null', 'null'],
    ['an array', '[1,2]'],
    ['a number', '42'],
    ['a string', '"ping"'],
    ['unknown t', '{"v":0,"t":"dance"}'],
    ['missing t', '{"v":0,"id":1}'],
    ['missing v', '{"t":"ping","id":1}'],
    ['v: 1', '{"v":1,"t":"ping","id":1}'],
    ['v as string', '{"v":"0","t":"ping","id":1}'],
    ['id as string', '{"v":0,"t":"ping","id":"1"}'],
    ['fractional id', '{"v":0,"t":"ping","id":1.5}'],
    ['negative id', '{"v":0,"t":"ping","id":-1}'],
    ['infinite id', '{"v":0,"t":"ping","id":1e400}'],
    ['missing id', '{"v":0,"t":"ping"}'],
    ['a server-only type', '{"v":0,"t":"pong","id":1}'],
  ])('rejects %s', (_name, raw) => {
    const result = parsePhoneMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).not.toBe('');
  });
});

describe('parseServerMessage', () => {
  it.each<ServerMessage>([
    { v: 0, t: 'welcome', phoneNumber: 1 },
    { v: 0, t: 'pong', id: 7 },
    { v: 0, t: 'error', code: 'badMessage', message: 'unknown message type' },
    { v: 0, t: 'error', code: 'wrongRoom', message: 'x' },
    { v: 0, t: 'error', code: 'roomFull', message: 'x' },
    { v: 0, t: 'error', code: 'badName', message: 'x' },
    { v: 0, t: 'error', code: 'alreadyJoined', message: 'x' },
    { v: 0, t: 'lobbyInfo', room: 'MRÓZ', joinUrl: null, players: [] },
    {
      v: 0,
      t: 'lobbyInfo',
      room: 'MRÓZ',
      joinUrl: 'http://192.168.1.20:3000/phone/?room=MROZ',
      players: [
        { id: 'p1', name: 'Ola' },
        { id: 'p2', name: 'Kuba' },
      ],
    },
    { v: 0, t: 'status', phones: 0 },
    { v: 0, t: 'pinged', phoneNumber: 3 },
  ])('accepts %o', (msg) => {
    expect(parseServerMessage(JSON.stringify(msg))).toEqual({ ok: true, msg });
  });

  it.each([
    ['welcome with phoneNumber 0', '{"v":0,"t":"welcome","phoneNumber":0}'],
    ['welcome without phoneNumber', '{"v":0,"t":"welcome"}'],
    ['pong with string id', '{"v":0,"t":"pong","id":"7"}'],
    ['lobbyInfo with an empty room', '{"v":0,"t":"lobbyInfo","room":"","joinUrl":null,"players":[]}'],
    ['lobbyInfo without joinUrl', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","players":[]}'],
    ['lobbyInfo without players', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null}'],
    ['lobbyInfo with a null player', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null,"players":[null]}'],
    [
      'lobbyInfo with an empty player name',
      '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null,"players":[{"id":"p1","name":""}]}',
    ],
    [
      'lobbyInfo with a player without an id',
      '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null,"players":[{"name":"Ola"}]}',
    ],
    ['error with unknown code', '{"v":0,"t":"error","code":"oops","message":"x"}'],
    ['error without message', '{"v":0,"t":"error","code":"badMessage"}'],
    ['status with negative phones', '{"v":0,"t":"status","phones":-1}'],
    ['pinged with fractional number', '{"v":0,"t":"pinged","phoneNumber":1.5}'],
    ['wrong version', '{"v":1,"t":"status","phones":0}'],
    ['a phone-only type', '{"v":0,"t":"ping","id":1}'],
    ['not JSON', '{'],
  ])('rejects %s', (_name, raw) => {
    expect(parseServerMessage(raw).ok).toBe(false);
  });
});

describe('message types', () => {
  it('carry the protocol version', () => {
    expect(PROTOCOL_VERSION).toBe(0);
    expectTypeOf<PhoneMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
    expectTypeOf<ServerMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
  });
});
