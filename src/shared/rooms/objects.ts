import { DIRECTIONS, neighbour } from '../grid/direction';
import { isInside, type GridSize, type Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import { readCloseUps, type CloseUpInFile } from './closeUps';
import type { Condition } from './conditions';
import {
  isFields,
  readFields,
  readItems,
  readLocalized,
  readRoomTile,
  readText,
  tileName,
  type Fields,
} from './fields';
import { readRules, type Rule } from './rules';

/** What the TV can draw. */
export const OBJECT_LOOKS = [
  'tree',
  'conveyor',
  'table',
  'shelf',
  'runeBoard',
  'present',
  'shaft',
  'safe',
  'door',
  'crate',
  'bed',
  'clock',
  'reindeer',
  'boiler',
  'valve',
  'drawers',
  'toy',
  'cookie',
  'book',
  'bigClock',
  'smallClock',
  'tray',
] as const;
export type ObjectLook = (typeof OBJECT_LOOKS)[number];

/** What can hang above a reindeer, instead of its name: two languages may be used at one table. */
export const REINDEER_SIGNS = ['star', 'moon', 'bell', 'nose'] as const;
export type ReindeerSign = (typeof REINDEER_SIGNS)[number];
/** On the plate of a valve, for the same reason. */
export const VALVE_SIGNS = ['star', 'moon', 'heart', 'sun', 'drop'] as const;
/** On the plate of a cabinet of drawers: the five of the valves, the bell of the reindeer, and two new ones. */
export const DRAWERS_SIGNS = ['star', 'bell', 'heart', 'moon', 'mitten', 'snowflake', 'sun', 'drop'] as const;
/** Which toy it is: the sign picks the drawing, there is no plate. */
export const TOY_SIGNS = ['drum', 'duck', 'train', 'bear'] as const;
export type ToySign = (typeof TOY_SIGNS)[number];
/** Which shape the gingerbread has: the sign picks the drawing, there is no plate. */
export const COOKIE_SIGNS = ['star', 'heart', 'moon'] as const;
export type CookieSign = (typeof COOKIE_SIGNS)[number];
/** The rune on the open pages. It changes during a room, see `signWhen`; without one the book is closed. */
export const BOOK_SIGNS = ['star', 'moon', 'heart', 'drop'] as const;
export type BookSign = (typeof BOOK_SIGNS)[number];
/** The time of day on the clocks of the tower, in its order; without one a clock shows no time. */
export const CLOCK_SIGNS = ['bell', 'sun', 'star', 'moon'] as const;
export type ClockSign = (typeof CLOCK_SIGNS)[number];
export type ObjectSign =
  (typeof REINDEER_SIGNS | typeof VALVE_SIGNS | typeof DRAWERS_SIGNS)[number] | ToySign;
/** For the field `sign` of the room file; the other looks have none. */
const FIXED_SIGNS_OF: Partial<Record<ObjectLook, readonly ObjectSign[]>> = {
  reindeer: REINDEER_SIGNS,
  valve: VALVE_SIGNS,
  drawers: DRAWERS_SIGNS,
  toy: TOY_SIGNS,
  cookie: COOKIE_SIGNS,
};
/** For the field `signWhen`, which these looks need; the other looks have none. */
const CHANGING_SIGNS_OF: Partial<Record<ObjectLook, readonly (BookSign | ClockSign)[]>> = {
  book: BOOK_SIGNS,
  bigClock: CLOCK_SIGNS,
  smallClock: CLOCK_SIGNS,
};
/** What the TV can get. */
const SIGNS_OF: Partial<Record<ObjectLook, readonly ObjectSign[]>> = {
  ...FIXED_SIGNS_OF,
  ...CHANGING_SIGNS_OF,
};
/** Those that cannot be drawn without a sign. */
export const LOOKS_NEEDING_SIGN: readonly ObjectLook[] = ['drawers', 'toy', 'cookie'];

/** What the TV may draw on an object only to make the room nicer: never a clue, an item or something to use. */
export const OBJECT_DECORS = ['presents', 'noteAndCandle'] as const;
export type ObjectDecor = (typeof OBJECT_DECORS)[number];
/** Each decoration fits only one look. */
const LOOK_OF_DECOR: Record<ObjectDecor, ObjectLook> = { presents: 'conveyor', noteAndCandle: 'table' };

/**
 * Those that the TV can also draw open: in an open bed Santa is awake, an open reindeer is fed, an open boiler is hot,
 * an open cabinet of drawers has one drawer pulled out with a letter, an open toy is playing, and an open cookie has icing.
 */
export const OPENING_LOOKS: readonly ObjectLook[] = [
  'safe',
  'door',
  'bed',
  'reindeer',
  'boiler',
  'valve',
  'drawers',
  'toy',
  'cookie',
];

/** In one place. */
export const MAX_ITEMS_IN_PLACE = 6;
/** On one tile of a look on which items are seen; the TV has no room to draw more. */
export const ITEMS_ON_TILE = 2;
/** The looks on which the TV draws the items of a place; into the others they go inside. */
export const LOOKS_WITH_ITEMS: readonly ObjectLook[] = ['table', 'conveyor'];

/** What makes an object a place for items. It is complete when it has all of them. */
export interface ItemPlace {
  /** Ids of the items that belong here, at least one. */
  readonly items: readonly string[];
  /** Set by the last item. */
  readonly flag: string;
  /** For the player who brings the last item. */
  readonly message: LocalizedText;
  /** For a player with an item that does not belong here. */
  readonly wrongMessage: LocalizedText;
  /** Without the flag it takes nothing and only says the message; left out = it never waits. */
  readonly waits?: { readonly flag: string; readonly message: LocalizedText };
}

/** While the flag is set, the object shows the sign. */
export interface SignWhen {
  readonly sign: BookSign | ClockSign;
  readonly flag: string;
}

export interface RoomObject {
  /** Unique in the room. */
  readonly id: string;
  readonly look: ObjectLook;
  /** Only of a reindeer, a valve, a cabinet of drawers, a toy or a cookie; the last three need one. Left out = none. */
  readonly sign?: ObjectSign;
  /** Only of a book or a clock of the tower, and always there: in the order of the file, because the first flag that is set decides. */
  readonly signWhen?: readonly SignWhen[];
  /** Only a picture; left out = none. Never on a place for items. */
  readonly decor?: ObjectDecor;
  /** At Start. At least one; for something on a wall the floor in front of it. The shape is drawn from the first one. */
  readonly tiles: readonly Tile[];
  /** Whether it keeps the elves away from its `tiles`. */
  readonly blocks: boolean;
  /** The tiles from which an elf can use it at Start. */
  readonly useFrom: readonly Tile[];
  /** What Action does; empty = nothing to use. */
  readonly rules: readonly Rule[];
  /** For "Next to you" on the phone; `null` exactly when there are no close-ups. */
  readonly name: LocalizedText | null;
  /** What the Magnifier shows; empty = nothing to look at. */
  readonly closeUps: readonly CloseUpInFile[];
  /** The flag with which it is open; `null` = it never is. */
  readonly openWhen: string | null;
  /** The flag after which it comes after the other objects in reach; `null` = it never does. */
  readonly lastWhen: string | null;
  /** `null` = no items belong here. */
  readonly place: ItemPlace | null;
}

export function isObjectLook(value: unknown): value is ObjectLook {
  return (OBJECT_LOOKS as readonly unknown[]).includes(value);
}

export function isDecorOf(look: ObjectLook, value: unknown): value is ObjectDecor {
  return (
    (OBJECT_DECORS as readonly unknown[]).includes(value) && LOOK_OF_DECOR[value as ObjectDecor] === look
  );
}

export function isSignOf(look: ObjectLook, value: unknown): value is ObjectSign {
  return ((SIGNS_OF[look] ?? []) as readonly unknown[]).includes(value);
}

/** In the changes of a level these stand next to the ids. */
const NOT_IDS = ['drawnCodes', 'plates', 'items'];

/** `flagsOfPlates` are set without any object. Throws an `Error` that names the place and the problem. */
export function readObjects(
  value: unknown,
  size: GridSize,
  flagsOfPlates: readonly string[] = [],
): RoomObject[] {
  if (!Array.isArray(value)) throw new Error('objects must be a list');
  const objects = value.map((item: unknown, i) => readObject(item, `objects[${i}]`, size));
  refuseSameIds(objects);
  refuseSharedBlockedTiles(objects);
  refuseFlagsNobodySets(objects, flagsOfPlates);
  return objects;
}

const PLACE_FIELDS = ['waitsFor', 'completeFlag', 'completeMessage', 'wrongMessage'];
/** Only for a place: both or neither. */
const WAITING_FIELDS = ['takesWhen', 'tooEarlyMessage'] as const;

const FIELDS = [
  'id',
  'look',
  'sign',
  'signWhen',
  'decor',
  'tiles',
  'blocks',
  'useFrom',
  'rules',
  'name',
  'closeUps',
  'openWhen',
  'lastWhen',
  ...PLACE_FIELDS,
  ...WAITING_FIELDS,
];

function readObject(value: unknown, place: string, size: GridSize): RoomObject {
  const fields = readFields(value, place, FIELDS);
  const { look, blocks } = fields;
  const id = readText(fields.id, `${place}.id`);
  if (NOT_IDS.includes(id)) throw new Error(`${place}.id must not be "${id}"`);
  if (!isObjectLook(look)) throw new Error(`${place}.look is not a known look: ${JSON.stringify(look)}`);
  if (typeof blocks !== 'boolean') throw new Error(`${place}.blocks must be true or false`);
  const readTiles = (list: unknown, name: string): Tile[] =>
    readItems(list, `${place}.${name}`, (item, itemPlace) => readRoomTile(item, itemPlace, size));
  const tiles = readTiles(fields.tiles, 'tiles');
  const useFrom =
    fields.useFrom === undefined ? tilesNextTo(tiles, size) : readTiles(fields.useFrom, 'useFrom');
  const rules = fields.rules === undefined ? [] : readRules(fields.rules, `${place}.rules`);
  refuseWrongPush(rules, { blocks, tiles, hasUseFrom: fields.useFrom !== undefined }, place);
  const itemPlace = readItemPlace(fields, { look, tiles, rules }, place);
  const lookingAt = readLookingAt(fields, place);
  if (lookingAt.closeUps.length === 0) refuseShowCloseUp(rules, place);
  const openWhen = readOptionalFlag(fields, 'openWhen', place);
  if (openWhen !== null && !OPENING_LOOKS.includes(look)) {
    throw new Error(`${place}.openWhen is only for the looks ${OPENING_LOOKS.join(', ')}`);
  }
  const lastWhen = readOptionalFlag(fields, 'lastWhen', place);
  const decor = readDecor(fields.decor, look, itemPlace !== null, `${place}.decor`);
  const sign = readSign(fields.sign, look, `${place}.sign`);
  const signWhen = readSignWhen(fields.signWhen, look, `${place}.signWhen`);
  return {
    ...{ id, look, ...sign, ...signWhen, ...decor, tiles, blocks, useFrom, rules },
    ...{ ...lookingAt, openWhen, lastWhen, place: itemPlace },
  };
}

function readSign(value: unknown, look: ObjectLook, place: string): Pick<RoomObject, 'sign'> {
  if (value === undefined && LOOKS_NEEDING_SIGN.includes(look)) {
    throw new Error(`${place} is missing, and the look ${look} needs one`);
  }
  if (value === undefined) return {};
  if (FIXED_SIGNS_OF[look] === undefined) {
    throw new Error(`${place} is only for the looks ${Object.keys(FIXED_SIGNS_OF).join(', ')}`);
  }
  if (!isSignOf(look, value)) throw new Error(`${place} is not a known sign: ${JSON.stringify(value)}`);
  return { sign: value };
}

function readSignWhen(value: unknown, look: ObjectLook, place: string): Pick<RoomObject, 'signWhen'> {
  const signs = CHANGING_SIGNS_OF[look];
  if (signs === undefined) {
    if (value === undefined) return {};
    throw new Error(`${place} is only for the looks ${Object.keys(CHANGING_SIGNS_OF).join(', ')}`);
  }
  if (value === undefined) throw new Error(`${place} is missing, and the look ${look} needs one`);
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  const signWhen = Object.entries(value).map(([name, flag]): SignWhen => {
    const sign = signs.find((one) => one === name);
    if (sign === undefined) throw new Error(`${place} has an unknown sign: ${JSON.stringify(name)}`);
    return { sign, flag: readText(flag, `${place}.${sign}`) };
  });
  if (signWhen.length === 0) throw new Error(`${place} must have at least one sign`);
  signWhen.forEach(({ sign, flag }, i) => {
    const first = signWhen.find((other) => other.flag === flag);
    if (first !== undefined && first !== signWhen[i]) {
      throw new Error(`${place}.${first.sign} and ${place}.${sign} have the same flag "${flag}"`);
    }
  });
  return { signWhen };
}

function readDecor(
  value: unknown,
  look: ObjectLook,
  isPlace: boolean,
  place: string,
): Pick<RoomObject, 'decor'> {
  if (value === undefined) return {};
  if (!(OBJECT_DECORS as readonly unknown[]).includes(value)) {
    throw new Error(`${place} is not a known decoration: ${JSON.stringify(value)}`);
  }
  const decor = value as ObjectDecor;
  if (LOOK_OF_DECOR[decor] !== look) {
    throw new Error(`${place} "${decor}" is only for the look ${LOOK_OF_DECOR[decor]}`);
  }
  if (isPlace) throw new Error(`${place} must be left out, because the object is a place for items`);
  return { decor };
}

function readOptionalFlag(fields: Fields, name: 'openWhen' | 'lastWhen', place: string): string | null {
  return fields[name] === undefined ? null : readText(fields[name], `${place}.${name}`);
}

/** The four fields of a place: all or none. A place can also wait for a flag. */
function readItemPlace(
  fields: Fields,
  { look, tiles, rules }: Pick<RoomObject, 'look' | 'tiles' | 'rules'>,
  place: string,
): ItemPlace | null {
  if (PLACE_FIELDS.every((field) => fields[field] === undefined)) {
    const alone = WAITING_FIELDS.find((field) => fields[field] !== undefined);
    if (alone !== undefined) throw new Error(`${place}.${alone} is only for a place with waitsFor`);
    return null;
  }
  const waitsFor = `${place}.waitsFor`;
  const items = readItems(fields.waitsFor, waitsFor, readText);
  if (items.length > MAX_ITEMS_IN_PLACE) {
    throw new Error(`${waitsFor} has ${items.length} items, and the most is ${MAX_ITEMS_IN_PLACE}`);
  }
  const most = tiles.length * ITEMS_ON_TILE;
  if (LOOKS_WITH_ITEMS.includes(look) && items.length > most) {
    throw new Error(`${waitsFor} has ${items.length} items, but its ${look} has room for ${most}`);
  }
  refusePushedPlace(rules, waitsFor);
  return {
    items,
    flag: readText(fields.completeFlag, `${place}.completeFlag`),
    message: readLocalized(fields.completeMessage, `${place}.completeMessage`),
    wrongMessage: readLocalized(fields.wrongMessage, `${place}.wrongMessage`),
    ...readWaits(fields, place),
  };
}

function readWaits({ takesWhen, tooEarlyMessage }: Fields, place: string): Pick<ItemPlace, 'waits'> {
  if (takesWhen === undefined && tooEarlyMessage === undefined) return {};
  if (takesWhen === undefined) {
    throw new Error(`${place}.takesWhen is missing, but the place has tooEarlyMessage`);
  }
  if (tooEarlyMessage === undefined) {
    throw new Error(`${place}.tooEarlyMessage is missing, but the place has takesWhen`);
  }
  return {
    waits: {
      flag: readText(takesWhen, `${place}.takesWhen`),
      message: readLocalized(tooEarlyMessage, `${place}.tooEarlyMessage`),
    },
  };
}

function refusePushedPlace(rules: readonly Rule[], waitsFor: string): void {
  rules.forEach(({ effects }, i) => {
    const j = effects.findIndex(({ type }) => type === 'push');
    if (j === -1) return;
    throw new Error(`${waitsFor} must be left out, because rules[${i}].effects[${j}] pushes the object`);
  });
}

/** A pushed object must take its place on the floor and the tiles to use it from with it. */
function refuseWrongPush(
  rules: readonly Rule[],
  { blocks, tiles, hasUseFrom }: { blocks: boolean; tiles: readonly Tile[]; hasUseFrom: boolean },
  place: string,
): void {
  rules.forEach(({ effects }, i) =>
    effects.forEach(({ type }, j) => {
      if (type !== 'push') return;
      const because = `because rules[${i}].effects[${j}] pushes the object`;
      if (!blocks) throw new Error(`${place}.blocks must be true, ${because}`);
      if (tiles.length > 1) throw new Error(`${place}.tiles must be one tile, ${because}`);
      if (hasUseFrom) throw new Error(`${place}.useFrom must be left out, ${because}`);
    }),
  );
}

function refuseShowCloseUp(rules: readonly Rule[], place: string): void {
  rules.forEach(({ effects }, i) => {
    const j = effects.findIndex(({ type }) => type === 'showCloseUp');
    if (j === -1) return;
    throw new Error(`${place}.closeUps is missing, but rules[${i}].effects[${j}] shows a close-up`);
  });
}

/** The name and the close-ups: both or neither. */
function readLookingAt({ name, closeUps }: Fields, place: string): Pick<RoomObject, 'name' | 'closeUps'> {
  if (name === undefined && closeUps === undefined) return { name: null, closeUps: [] };
  if (closeUps === undefined) throw new Error(`${place}.closeUps is missing, but the object has a name`);
  if (name === undefined) throw new Error(`${place}.name is missing, but the object has close-ups`);
  return {
    name: readLocalized(name, `${place}.name`),
    closeUps: readCloseUps(closeUps, `${place}.closeUps`),
  };
}

/** One step away, not diagonally, inside the room. */
export function tilesNextTo(tiles: readonly Tile[], size: GridSize): Tile[] {
  const around = tiles.flatMap((tile) => DIRECTIONS.map((dir) => neighbour(tile, dir)));
  return around.filter(
    (tile, i) => isInside(tile, size) && !hasTile(tiles, tile) && !hasTile(around.slice(0, i), tile),
  );
}

export function hasTile(tiles: readonly Tile[], { x, y }: Tile): boolean {
  return tiles.some((tile) => tile.x === x && tile.y === y);
}

function refuseSameIds(objects: readonly RoomObject[]): void {
  objects.forEach(({ id }, i) => {
    const first = objects.findIndex((other) => other.id === id);
    if (first !== i) throw new Error(`objects[${first}] and objects[${i}] have the same id "${id}"`);
  });
}

function refuseSharedBlockedTiles(objects: readonly RoomObject[]): void {
  const owners = new Map<string, number>();
  objects.forEach(({ blocks, tiles }, i) => {
    if (!blocks) return;
    for (const tile of tiles) {
      const name = tileName(tile);
      const owner = owners.get(name) ?? i;
      if (owner !== i) throw new Error(`objects[${owner}] and objects[${i}] both block ${name}`);
      owners.set(name, i);
    }
  });
}

/** Places set flags, too, but a place may wait for another flag first. */
export function flagsOfRulesAndKeypads(objects: readonly RoomObject[]): string[] {
  const effects = objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
  const keypads = objects.flatMap(({ closeUps }) => closeUps.flatMap(({ keypad }) => keypad ?? []));
  return [
    ...effects.flatMap((effect) => (effect.type === 'setFlag' ? [effect.flag] : [])),
    ...keypads.map(({ flag }) => flag),
  ];
}

function refuseFlagsNobodySets(objects: readonly RoomObject[], flagsOfPlates: readonly string[]): void {
  const flagsOfPlaces = objects.flatMap(({ place }) => place?.flag ?? []);
  const set = new Set([...flagsOfRulesAndKeypads(objects), ...flagsOfPlaces, ...flagsOfPlates]);
  const checkFlag = (flag: string, place: string): void => {
    if (!set.has(flag)) throw new Error(`${place}: no effect in the room sets the flag "${flag}"`);
  };
  const check = (items: readonly { readonly conditions: readonly Condition[] }[], place: string): void =>
    items.forEach(({ conditions }, j) =>
      conditions.forEach((condition, k) => {
        if (condition.type === 'flag') checkFlag(condition.flag, `${place}[${j}].conditions[${k}]`);
      }),
    );
  objects.forEach(({ rules, closeUps, signWhen = [], openWhen, lastWhen }, i) => {
    check(rules, `objects[${i}].rules`);
    check(closeUps, `objects[${i}].closeUps`);
    for (const { sign, flag } of signWhen) checkFlag(flag, `objects[${i}].signWhen.${sign}`);
    if (openWhen !== null) checkFlag(openWhen, `objects[${i}].openWhen`);
    if (lastWhen !== null) checkFlag(lastWhen, `objects[${i}].lastWhen`);
  });
}
