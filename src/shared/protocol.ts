// Network messages between the server, the TV and the phones (see docs/architecture/PROTOCOL.md).
// Every message is JSON `{ v, t, ...fields }`; `v` is the protocol version.

import { ACTION_NAMES, type ActionName } from './game/deeds';
import { TOAST_CODES, type Toast, type ToastCode } from './game/gameState';
import type { ItemSpot } from './game/items';
import type { CarriedItem, CloseUpView, KeypadView, PhoneView } from './game/phoneView';
import {
  PLATE_STATES,
  type PlateProgress,
  type PlateState,
  type PlateView,
  type TvPlateGroup,
} from './game/plates';
import type { GameAction } from './game/reduceGame';
import type { TvMapView } from './game/tvMap';
import type { TvItem, TvObject, TvOpenRoom, TvPlayer, TvRoom, TvRoomView, TvView } from './game/tvView';
import { isDirection } from './grid/direction';
import { isInside, isPositiveInteger, readTile } from './grid/tile';
import { localizedTextProblem, type LocalizedText } from './i18n/localizedText';
import { isElfId } from './lobby/elves';
import { isLevel } from './lobby/level';
import type { PlayerId } from './lobby/lobby';
import type { LobbyAction } from './lobby/reduceLobby';
import type { SavedGameView, TakenElf, TvLobby, TvLobbyPlayer } from './lobby/views';
import { digitProblem, type CloseUpLine, type CodeDigit } from './rooms/closeUps';
import { MAX_CODE_LENGTH, isDigits } from './rooms/keypad';
import { isItemColor, isItemLook, isRadius } from './rooms/items';
import { LOOKS_NEEDING_SIGN, MAX_ITEMS_IN_PLACE, isDecorOf, isObjectLook, isSignOf } from './rooms/objects';
import { MAX_HOLD_SECONDS, MAX_PLATES } from './rooms/plates';
import { MAX_ENDING_SENTENCES } from './rooms/rules';

export const PROTOCOL_VERSION = 0;
type Version = typeof PROTOCOL_VERSION;

export type ErrorCode =
  | 'badMessage'
  | 'wrongRoom'
  | 'roomFull'
  | 'badName'
  | 'alreadyJoined'
  | 'elfTaken'
  | 'cannotStart'
  | 'gameStarted'
  | 'notAllowed'
  /** A newer connection has taken the seat of this one. */
  | 'replaced';

/** Phone → server. */
export type PhoneMessage =
  /** With the token of an existing seat the name does not matter. */
  | { v: Version; t: 'join'; room: string; name: string; sessionToken?: string }
  | ({ v: Version } & LobbyAction)
  | ({ v: Version } & GameAction)
  /** Only from the host after a room that is not the last one. */
  | { v: Version; t: 'nextRoom' }
  /** Only from the host after the last room. */
  | { v: Version; t: 'playAgain' };

/** Server → phone. */
export type ServerToPhoneMessage =
  /** `sessionToken` is the secret that gives the seat back; only this phone may know it. */
  | { v: Version; t: 'welcome'; playerId: PlayerId; name: string; sessionToken: string }
  | ({ v: Version; t: 'phoneView' } & PhoneView)
  | { v: Version; t: 'error'; code: ErrorCode; message: string };

/** Server → TV. */
export type ServerToTvMessage =
  | ({ v: Version; t: 'lobbyInfo'; joinUrl: string | null } & TvLobby)
  | ({ v: Version; t: 'tvView' } & TvView)
  | { v: Version; t: 'error'; code: ErrorCode; message: string };

export type ServerMessage = ServerToPhoneMessage | ServerToTvMessage;

export type ParseResult<T> = { ok: true; msg: T } | { ok: false; reason: string };

type Fields = Record<string, unknown>;

const ERROR_CODES: readonly string[] = [
  'badMessage',
  'wrongRoom',
  'roomFull',
  'badName',
  'alreadyJoined',
  'elfTaken',
  'cannotStart',
  'gameStarted',
  'notAllowed',
  'replaced',
] satisfies ErrorCode[];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/** `null` when the value is not a list or `readItem` refuses one of its items. */
function readList<T>(value: unknown, readItem: (item: Fields) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const list: T[] = [];
  for (const item of value as unknown[]) {
    const read = typeof item === 'object' && item !== null ? readItem(item as Fields) : null;
    if (read === null) return null;
    list.push(read);
  }
  return list;
}

function readLobbyPlayer({ id, name, elf, ready, connected }: Fields): TvLobbyPlayer | null {
  if (!isNonEmptyString(id) || !isNonEmptyString(name)) return null;
  if ((elf !== null && !isElfId(elf)) || typeof ready !== 'boolean') return null;
  return typeof connected === 'boolean' ? { id, name, elf, ready, connected } : null;
}

function readTakenElf({ elf, name }: Fields): TakenElf | null {
  return isElfId(elf) && isNonEmptyString(name) ? { elf, name } : null;
}

function readTvRoom(value: unknown): TvOpenRoom | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, cols, rows, tileWidth, number, name } = value as Fields;
  if (!isNonEmptyString(id)) return null;
  if (!isPositiveInteger(cols) || !isPositiveInteger(rows) || !isPositiveInteger(tileWidth)) return null;
  if (!isPositiveInteger(number) || localizedTextProblem(name) !== null) return null;
  return { id, cols, rows, tileWidth, number, name: name as LocalizedText };
}

function readTvPlayer(fields: Fields, room: TvRoom): TvPlayer | null {
  const { id, name, elf, connected, looking } = fields;
  if (!isNonEmptyString(id) || !isNonEmptyString(name) || !isElfId(elf)) return null;
  if (typeof connected !== 'boolean' || typeof looking !== 'boolean') return null;
  if (!connected) {
    return fields.tile === null && !looking ? { id, name, elf, connected, tile: null, looking } : null;
  }
  const tile = readTile(fields.tile);
  return tile !== null && isInside(tile, room) ? { id, name, elf, connected, tile, looking } : null;
}

function readTvObject({ id, look, sign, decor, tiles, open }: Fields, room: TvRoom): TvObject | null {
  if (!isNonEmptyString(id) || !isObjectLook(look) || typeof open !== 'boolean') return null;
  if (sign !== undefined && !isSignOf(look, sign)) return null;
  if (sign === undefined && LOOKS_NEEDING_SIGN.includes(look)) return null;
  if (decor !== undefined && !isDecorOf(look, decor)) return null;
  const places = readList(tiles, (item) => {
    const tile = readTile(item);
    return tile !== null && isInside(tile, room) ? tile : null;
  });
  if (places === null || places.length === 0) return null;
  const extra = { ...(sign === undefined ? {} : { sign }), ...(decor === undefined ? {} : { decor }) };
  return { id, look, ...extra, tiles: places, open };
}

function readPlateCount({ occupied, needed }: Fields): Pick<PlateView, 'occupied' | 'needed'> | null {
  if (!isPositiveInteger(needed) || needed > MAX_PLATES) return null;
  if (occupied !== 0 && !isPositiveInteger(occupied)) return null;
  return occupied <= needed ? { occupied, needed } : null;
}

/** `undefined` = not a progress; `null` is a valid value: none. */
function readPlateProgress(value: unknown): PlateProgress | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { sameTime, secondsLeft, ...rest } = value as Fields;
  const count = readPlateCount(rest);
  if (count === null || typeof sameTime !== 'boolean') return undefined;
  if (secondsLeft !== null && (!isPositiveInteger(secondsLeft) || secondsLeft > MAX_HOLD_SECONDS)) {
    return undefined;
  }
  return { ...count, sameTime, secondsLeft };
}

function readTvPlateGroup(fields: Fields, room: TvRoom): TvPlateGroup | null {
  const plates = readList(fields.plates, ({ tile: place, state }) => {
    const tile = readTile(place);
    if (tile === null || !isInside(tile, room)) return null;
    return (PLATE_STATES as readonly unknown[]).includes(state) ? { tile, state: state as PlateState } : null;
  });
  const progress = readPlateProgress(fields.progress);
  return plates === null || plates.length === 0 || progress === undefined ? null : { plates, progress };
}

type PlayersAndObjects = Pick<TvView & { scene: 'room' }, 'room' | 'players' | 'objects'>;

/** The elf must be on the floor, and the object one of this view. */
function readItemSpot(value: unknown, { room, players, objects }: PlayersAndObjects): ItemSpot | null {
  if (typeof value !== 'object' || value === null) return null;
  const { elf, object, nth, ...rest } = value as Fields;
  if (rest.tile !== undefined) {
    const tile = readTile(rest.tile);
    return tile !== null && isInside(tile, room) ? { tile } : null;
  }
  if (elf !== undefined) {
    const isThere = isElfId(elf) && players.some((player) => player.elf === elf && player.tile !== null);
    return isThere ? { elf } : null;
  }
  if (!isNonEmptyString(object) || !objects.some(({ id }) => id === object)) return null;
  if (nth !== 0 && !isPositiveInteger(nth)) return null;
  return nth < MAX_ITEMS_IN_PLACE ? { object, nth } : null;
}

function readTvItem({ look, color, hasLabel, at, radius }: Fields, view: PlayersAndObjects): TvItem | null {
  if (!isItemLook(look) || typeof hasLabel !== 'boolean') return null;
  if (radius !== undefined && (look !== 'lantern' || !isRadius(radius))) return null;
  const spot = readItemSpot(at, view);
  if (spot === null) return null;
  if (look === 'present') return isItemColor(color) ? { look, color, hasLabel, at: spot } : null;
  if (color !== null) return null;
  return { look, color, hasLabel, at: spot, ...(radius === undefined ? {} : { radius }) };
}

/** A dark room has exactly one lantern, with its radius; otherwise nothing has one. */
function fitsTheDark(items: readonly TvItem[], dark: boolean): boolean {
  const lanterns = items.filter(({ look }) => look === 'lantern');
  const shining = lanterns.filter(({ radius }) => radius !== undefined);
  return dark ? lanterns.length === 1 && shining.length === 1 : shining.length === 0;
}

/** `undefined` = not an item; `null` is a valid value: empty hands. */
function readCarriedItem(value: unknown): CarriedItem | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { name, label } = value as Fields;
  const read = { name: readOptionalText(name), label: readOptionalText(label) };
  return read.name && read.label !== undefined ? { name: read.name, label: read.label } : undefined;
}

/** `undefined` = not a plate; `null` is a valid value: none. */
function readPlateView(value: unknown): PlateView | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { goneOut, ...rest } = value as Fields;
  const count = readPlateCount(rest);
  return count === null || typeof goneOut !== 'boolean' ? undefined : { ...count, goneOut };
}

/** `undefined` = not a toast; `null` is a valid value: no message. */
function readToast(value: unknown): Toast | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { number, text } = value as Fields;
  if (!isPositiveInteger(number)) return undefined;
  if ((TOAST_CODES as readonly unknown[]).includes(text)) return { number, text: text as ToastCode };
  return localizedTextProblem(text) === null ? { number, text: text as LocalizedText } : undefined;
}

/** `undefined` = not a localized text; `null` is a valid value: nothing. */
function readOptionalText(value: unknown): LocalizedText | null | undefined {
  if (value === null) return null;
  return localizedTextProblem(value) === null ? (value as LocalizedText) : undefined;
}

/** `undefined` = not valid; without a saved game the field is left out. */
function readSavedGameField(value: unknown): { savedGame?: SavedGameView } | undefined {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null) return undefined;
  const { nextRoom, playOn } = value as Fields;
  if (localizedTextProblem(nextRoom) !== null || typeof playOn !== 'boolean') return undefined;
  return { savedGame: { nextRoom: nextRoom as LocalizedText, playOn } };
}

function readCloseUpLine({ text, crossedOut }: Fields): CloseUpLine | null {
  if (localizedTextProblem(text) !== null || typeof crossedOut !== 'boolean') return null;
  return { text: text as LocalizedText, crossedOut };
}

/** `undefined` = not a digit; `null` is a valid value: no digit. */
function readDigit(value: unknown): CodeDigit | null | undefined {
  if (value === null) return null;
  if (digitProblem(value) !== null) return undefined;
  const { value: digit, place, of } = value as CodeDigit;
  return { value: digit, place, of };
}

/** `undefined` = not a keypad; `null` is a valid value: no keypad. */
function readKeypadView(value: unknown): KeypadView | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { length, wrongCodes } = value as Fields;
  if (!isPositiveInteger(length) || length > MAX_CODE_LENGTH) return undefined;
  return wrongCodes === 0 || isPositiveInteger(wrongCodes) ? { length, wrongCodes } : undefined;
}

/** `undefined` = not a close-up; `null` is a valid value: none is open. */
function readCloseUp(value: unknown): CloseUpView | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { look, open, title, helper, ...rest } = value as Fields;
  if (!isObjectLook(look) || typeof open !== 'boolean') return undefined;
  if (localizedTextProblem(title) !== null) return undefined;
  const lines = readList(rest.lines, readCloseUpLine);
  if (lines === null || lines.length === 0) return undefined;
  const digit = readDigit(rest.digit);
  if (digit === undefined || (helper !== null && !isElfId(helper))) return undefined;
  const keypad = readKeypadView(rest.keypad);
  if (keypad === undefined) return undefined;
  return { look, open, title: title as LocalizedText, lines, digit, helper, keypad };
}

const PHONE_SCREENS: readonly unknown[] = [
  'chooseElf',
  'lobby',
  'pad',
  'done',
  'onTheWay',
] satisfies PhoneView['screen'][];

function readPhoneView(m: Fields & { t: string }): ParseResult<ServerToPhoneMessage> {
  const { screen, elf, isHost, hostName, canStart, waitingFor, level } = m;
  if (!PHONE_SCREENS.includes(screen)) return invalidField(m.t, 'screen');
  if (elf !== null && !isElfId(elf)) return invalidField(m.t, 'elf');
  const takenElves = readList(m.takenElves, readTakenElf);
  if (takenElves === null) return invalidField(m.t, 'takenElves');
  if (typeof isHost !== 'boolean') return invalidField(m.t, 'isHost');
  if (!isNonEmptyString(hostName)) return invalidField(m.t, 'hostName');
  if (typeof canStart !== 'boolean') return invalidField(m.t, 'canStart');
  if (!Array.isArray(waitingFor) || !waitingFor.every(isNonEmptyString)) {
    return invalidField(m.t, 'waitingFor');
  }
  if (!isLevel(level)) return invalidField(m.t, 'level');
  const savedGame = readSavedGameField(m.savedGame);
  if (savedGame === undefined) return invalidField(m.t, 'savedGame');
  const toast = readToast(m.toast);
  if (toast === undefined) return invalidField(m.t, 'toast');
  const nearby = readOptionalText(m.nearby);
  if (nearby === undefined) return invalidField(m.t, 'nearby');
  const closeUp = readCloseUp(m.closeUp);
  if (closeUp === undefined) return invalidField(m.t, 'closeUp');
  const plate = readPlateView(m.plate);
  if (plate === undefined) return invalidField(m.t, 'plate');
  const carrying = readCarriedItem(m.carrying);
  if (carrying === undefined) return invalidField(m.t, 'carrying');
  const itemHere = readOptionalText(m.itemHere);
  if (itemHere === undefined) return invalidField(m.t, 'itemHere');
  if (!(ACTION_NAMES as readonly unknown[]).includes(m.action)) return invalidField(m.t, 'action');
  if (typeof m.hasNextRoom !== 'boolean') return invalidField(m.t, 'hasNextRoom');
  if (m.inDark !== undefined && m.inDark !== true) return invalidField(m.t, 'inDark');
  if (m.film !== undefined && m.film !== true) return invalidField(m.t, 'film');
  return {
    ok: true,
    msg: {
      v: PROTOCOL_VERSION,
      t: 'phoneView',
      screen: screen as PhoneView['screen'],
      elf,
      takenElves,
      isHost,
      hostName,
      canStart,
      waitingFor,
      level,
      toast,
      nearby,
      closeUp,
      plate,
      carrying,
      itemHere,
      action: m.action as ActionName,
      hasNextRoom: m.hasNextRoom,
      ...(m.inDark === undefined ? {} : { inDark: m.inDark }),
      ...(m.film === undefined ? {} : { film: m.film }),
      ...savedGame,
    },
  };
}

function readMapFloor({ name, rooms }: Fields): TvMapView['floors'][number] | null {
  const floorName = readOptionalText(name) ?? null;
  const names = readList(rooms, (room) => readOptionalText(room) ?? null);
  return floorName === null || names === null || names.length === 0
    ? null
    : { name: floorName, rooms: names };
}

function readMapPlayer({ elf, connected }: Fields): TvMapView['players'][number] | null {
  return isElfId(elf) && typeof connected === 'boolean' ? { elf, connected } : null;
}

function readTvMap(m: Fields & { t: string }): ParseResult<ServerToTvMessage> {
  const { next } = m;
  const floors = readList(m.floors, readMapFloor);
  if (floors === null || floors.length === 0) return invalidField(m.t, 'floors');
  const roomCount = floors.reduce((sum, { rooms }) => sum + rooms.length, 0);
  if (!isPositiveInteger(next) || next >= roomCount) return invalidField(m.t, 'next');
  const players = readList(m.players, readMapPlayer);
  if (players === null) return invalidField(m.t, 'players');
  return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'tvView', scene: 'map', floors, next, players } };
}

/** `undefined` = not valid. */
function readEnding(value: unknown): LocalizedText[] | null | undefined {
  if (value === null) return null;
  const sentences = readList(value, (text) =>
    localizedTextProblem(text) === null ? (text as unknown as LocalizedText) : null,
  );
  const isValid = sentences !== null && sentences.length > 0 && sentences.length <= MAX_ENDING_SENTENCES;
  return isValid ? sentences : undefined;
}

function readTvView(m: Fields & { t: string }): ParseResult<ServerToTvMessage> {
  const { scene, title, seconds, hostId, hasNextRoom, totalSeconds } = m;
  if (scene === 'map') return readTvMap(m);
  if (scene !== 'room' && scene !== 'roomDone') return invalidField(m.t, 'scene');
  const room = readTvRoom(m.room);
  if (room === null) return invalidField(m.t, 'room');
  const players = readList(m.players, (player) => readTvPlayer(player, room));
  if (players === null) return invalidField(m.t, 'players');
  const objects = readList(m.objects, (object) => readTvObject(object, room));
  if (objects === null) return invalidField(m.t, 'objects');
  const plates = readList(m.plates, (group) => readTvPlateGroup(group, room));
  if (plates === null) return invalidField(m.t, 'plates');
  const items = readList(m.items, (item) => readTvItem(item, { room, players, objects }));
  if (m.dark !== undefined && m.dark !== true) return invalidField(m.t, 'dark');
  const dark: Pick<TvRoomView, 'dark'> = m.dark === undefined ? {} : { dark: m.dark };
  if (items === null || !fitsTheDark(items, m.dark === true)) return invalidField(m.t, 'items');
  const parts = { room, players, objects, plates, items, ...dark };
  const view = { v: PROTOCOL_VERSION, t: 'tvView', ...parts } as const;
  if (scene === 'room') {
    const { elapsedMs, mistakes } = m;
    if (elapsedMs !== 0 && !isPositiveInteger(elapsedMs)) return invalidField(m.t, 'elapsedMs');
    if (mistakes !== 0 && !isPositiveInteger(mistakes)) return invalidField(m.t, 'mistakes');
    return { ok: true, msg: { ...view, scene, elapsedMs, mistakes } };
  }
  if (localizedTextProblem(title) !== null) return invalidField(m.t, 'title');
  if (seconds !== 0 && !isPositiveInteger(seconds)) return invalidField(m.t, 'seconds');
  if (hostId !== null && !isNonEmptyString(hostId)) return invalidField(m.t, 'hostId');
  if (typeof hasNextRoom !== 'boolean') return invalidField(m.t, 'hasNextRoom');
  if (totalSeconds !== null && totalSeconds !== 0 && !isPositiveInteger(totalSeconds)) {
    return invalidField(m.t, 'totalSeconds');
  }
  const ending = readEnding(m.ending);
  if (ending === undefined) return invalidField(m.t, 'ending');
  if (m.saved !== undefined && m.saved !== true) return invalidField(m.t, 'saved');
  const end = { title: title as LocalizedText, seconds, hostId, hasNextRoom, totalSeconds, ending };
  const saved = m.saved === undefined ? {} : ({ saved: true } as const);
  return { ok: true, msg: { ...view, scene, ...end, ...saved } };
}

function readEnvelope(raw: string): ParseResult<Fields & { t: string }> {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'not valid JSON' };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { ok: false, reason: 'message must be a JSON object' };
  }
  const fields = data as Fields;
  if (fields.v !== PROTOCOL_VERSION) {
    return { ok: false, reason: `field v must be ${PROTOCOL_VERSION}` };
  }
  if (typeof fields.t !== 'string') {
    return { ok: false, reason: 'field t must be a string' };
  }
  return { ok: true, msg: { ...fields, t: fields.t } };
}

function invalidField(t: string, field: string): { ok: false; reason: string } {
  return { ok: false, reason: `invalid field ${field} in ${t}` };
}

export function parsePhoneMessage(raw: string): ParseResult<PhoneMessage> {
  const envelope = readEnvelope(raw);
  if (!envelope.ok) return envelope;
  const m = envelope.msg;
  switch (m.t) {
    case 'join':
      if (typeof m.room !== 'string') return invalidField(m.t, 'room');
      if (typeof m.name !== 'string') return invalidField(m.t, 'name');
      if (m.sessionToken !== undefined && typeof m.sessionToken !== 'string') {
        return invalidField(m.t, 'sessionToken');
      }
      return {
        ok: true,
        msg: {
          v: PROTOCOL_VERSION,
          t: 'join',
          room: m.room,
          name: m.name,
          ...(m.sessionToken === undefined ? {} : { sessionToken: m.sessionToken }),
        },
      };
    case 'chooseElf':
      if (!isElfId(m.elf)) return invalidField(m.t, 'elf');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'chooseElf', elf: m.elf } };
    case 'ready':
      if (typeof m.ready !== 'boolean') return invalidField(m.t, 'ready');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'ready', ready: m.ready } };
    case 'chooseLevel':
      if (!isLevel(m.level)) return invalidField(m.t, 'level');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'chooseLevel', level: m.level } };
    case 'chooseGame':
      if (typeof m.playOn !== 'boolean') return invalidField(m.t, 'playOn');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'chooseGame', playOn: m.playOn } };
    case 'start':
    case 'nextRoom':
    case 'playAgain':
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: m.t } };
    case 'move':
      if (!isDirection(m.dir)) return invalidField(m.t, 'dir');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'move', dir: m.dir } };
    case 'action':
    case 'inspect':
    case 'closePanel':
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: m.t } };
    case 'keypad':
      if (!isDigits(m.digits)) return invalidField(m.t, 'digits');
      return { ok: true, msg: { v: PROTOCOL_VERSION, t: 'keypad', digits: m.digits } };
    default:
      return { ok: false, reason: `unknown message type ${m.t}` };
  }
}

export function parseServerMessage(raw: string): ParseResult<ServerMessage> {
  const envelope = readEnvelope(raw);
  if (!envelope.ok) return envelope;
  const m = envelope.msg;
  const v = PROTOCOL_VERSION;
  switch (m.t) {
    case 'welcome':
      if (!isNonEmptyString(m.playerId)) return invalidField(m.t, 'playerId');
      if (!isNonEmptyString(m.name)) return invalidField(m.t, 'name');
      if (!isNonEmptyString(m.sessionToken)) return invalidField(m.t, 'sessionToken');
      return {
        ok: true,
        msg: { v, t: 'welcome', playerId: m.playerId, name: m.name, sessionToken: m.sessionToken },
      };
    case 'error':
      if (typeof m.code !== 'string' || !ERROR_CODES.includes(m.code)) return invalidField(m.t, 'code');
      if (typeof m.message !== 'string') return invalidField(m.t, 'message');
      return { ok: true, msg: { v, t: 'error', code: m.code as ErrorCode, message: m.message } };
    case 'lobbyInfo': {
      if (!isNonEmptyString(m.room)) return invalidField(m.t, 'room');
      if (m.joinUrl !== null && typeof m.joinUrl !== 'string') return invalidField(m.t, 'joinUrl');
      const players = readList(m.players, readLobbyPlayer);
      if (players === null) return invalidField(m.t, 'players');
      if (m.hostId !== null && !isNonEmptyString(m.hostId)) return invalidField(m.t, 'hostId');
      if (typeof m.canStart !== 'boolean') return invalidField(m.t, 'canStart');
      if (!isLevel(m.level)) return invalidField(m.t, 'level');
      const savedGame = readSavedGameField(m.savedGame);
      if (savedGame === undefined) return invalidField(m.t, 'savedGame');
      const { room, joinUrl, hostId, canStart, level } = m;
      const lobby = { room, joinUrl, players, hostId, canStart, level, ...savedGame };
      return { ok: true, msg: { v, t: 'lobbyInfo', ...lobby } };
    }
    case 'phoneView':
      return readPhoneView(m);
    case 'tvView':
      return readTvView(m);
    default:
      return { ok: false, reason: `unknown message type ${m.t}` };
  }
}
