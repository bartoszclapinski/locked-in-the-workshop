import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  PROTOCOL_VERSION,
  parsePhoneMessage,
  parseServerMessage,
  type PhoneMessage,
  type ServerMessage,
} from './protocol';

describe('parsePhoneMessage', () => {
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
    ['a string', '"join"'],
    ['unknown t', '{"v":0,"t":"dance"}'],
    ['missing t', '{"v":0,"id":1}'],
    ['missing v', '{"t":"join","room":"MROZ","name":"Ola"}'],
    ['v: 1', '{"v":1,"t":"join","room":"MROZ","name":"Ola"}'],
    ['v as string', '{"v":"0","t":"join","room":"MROZ","name":"Ola"}'],
    ['the removed ping', '{"v":0,"t":"ping","id":1}'],
    ['a server-only type', '{"v":0,"t":"welcome","playerId":"p1","name":"Ola"}'],
  ])('rejects %s', (_name, raw) => {
    const result = parsePhoneMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).not.toBe('');
  });
});

describe('parseServerMessage', () => {
  it.each<ServerMessage>([
    { v: 0, t: 'welcome', playerId: 'p1', name: 'Ola 2' },
    { v: 0, t: 'error', code: 'badMessage', message: 'unknown message type' },
    { v: 0, t: 'error', code: 'wrongRoom', message: 'x' },
    { v: 0, t: 'error', code: 'roomFull', message: 'x' },
    { v: 0, t: 'error', code: 'badName', message: 'x' },
    { v: 0, t: 'error', code: 'alreadyJoined', message: 'x' },
    { v: 0, t: 'error', code: 'elfTaken', message: 'x' },
    { v: 0, t: 'error', code: 'cannotStart', message: 'x' },
    { v: 0, t: 'error', code: 'gameStarted', message: 'x' },
    { v: 0, t: 'error', code: 'notAllowed', message: 'x' },
    { v: 0, t: 'lobbyInfo', room: 'MRÓZ', joinUrl: null, players: [] },
    {
      v: 0,
      t: 'lobbyInfo',
      room: 'MRÓZ',
      joinUrl: 'http://192.168.1.20:3000/phone/?room=MROZ',
      players: [
        { id: 'p1', name: 'Ola', elf: 'strongman', ready: true },
        { id: 'p2', name: 'Kuba', elf: null, ready: false },
      ],
    },
  ])('accepts %o', (msg) => {
    expect(parseServerMessage(JSON.stringify(msg))).toEqual({ ok: true, msg });
  });

  it.each([
    ['welcome without a name', '{"v":0,"t":"welcome","playerId":"p1"}'],
    ['welcome without a playerId', '{"v":0,"t":"welcome","name":"Ola"}'],
    ['the old welcome', '{"v":0,"t":"welcome","phoneNumber":1}'],
    ['the removed pong', '{"v":0,"t":"pong","id":7}'],
    ['the removed pinged', '{"v":0,"t":"pinged","phoneNumber":1}'],
    ['lobbyInfo with an empty room', '{"v":0,"t":"lobbyInfo","room":"","joinUrl":null,"players":[]}'],
    ['lobbyInfo without joinUrl', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","players":[]}'],
    ['lobbyInfo without players', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null}'],
    ['lobbyInfo with a null player', '{"v":0,"t":"lobbyInfo","room":"MRÓZ","joinUrl":null,"players":[null]}'],
    ['error with unknown code', '{"v":0,"t":"error","code":"oops","message":"x"}'],
    ['error without message', '{"v":0,"t":"error","code":"badMessage"}'],
    ['the removed status', '{"v":0,"t":"status","phones":0}'],
    ['wrong version', '{"v":1,"t":"welcome","playerId":"p1","name":"Ola"}'],
    ['a phone-only type', '{"v":0,"t":"join","room":"MROZ","name":"Ola"}'],
    ['not JSON', '{'],
  ])('rejects %s', (_name, raw) => {
    expect(parseServerMessage(raw).ok).toBe(false);
  });
});

describe('a player in lobbyInfo', () => {
  const player = { id: 'p1', name: 'Ola', elf: 'tiny', ready: true };
  const parse = (changed: object) =>
    parseServerMessage(
      JSON.stringify({
        v: 0,
        t: 'lobbyInfo',
        room: 'MRÓZ',
        joinUrl: null,
        players: [{ ...player, ...changed }],
      }),
    );

  it('loses extra fields', () => {
    expect(parse({ secret: 1 })).toMatchObject({ ok: true, msg: { players: [player] } });
    expect(JSON.stringify(parse({ secret: 1 }))).not.toContain('secret');
  });

  it.each([
    { id: undefined },
    { id: '' },
    { name: undefined },
    { name: '' },
    { elf: undefined },
    { elf: 'santa' },
    { elf: 5 },
    { ready: undefined },
    { ready: 'yes' },
    { ready: null },
  ])('is rejected with %o', (changed) => {
    expect(parse(changed).ok).toBe(false);
  });
});

describe('message types', () => {
  it('carry the protocol version', () => {
    expect(PROTOCOL_VERSION).toBe(0);
    expectTypeOf<PhoneMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
    expectTypeOf<ServerMessage['v']>().toEqualTypeOf<typeof PROTOCOL_VERSION>();
  });
});
