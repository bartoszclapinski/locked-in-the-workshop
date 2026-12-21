import type { Level } from '../lobby/level';
import { isFields, readFields, type Fields } from './fields';

/** Normal is the room itself, so only these have changes. */
const OTHER_LEVELS = ['easy', 'hard'] as const satisfies readonly Level[];
export type OtherLevel = (typeof OTHER_LEVELS)[number];

/** What replaces the data of Normal. */
export interface ChangesOfLevel {
  /** By the id of the object: whole fields. */
  readonly objects: ReadonlyMap<string, Fields>;
  /** All drawn codes of the room, not checked yet; `undefined` = those of Normal. */
  readonly drawnCodes: unknown;
  /** By the id of the group of plates: whole fields. */
  readonly plates: ReadonlyMap<string, Fields>;
  /** By the id of the item: whole fields. */
  readonly items: ReadonlyMap<string, Fields>;
}
export type LevelChanges = Readonly<Record<OtherLevel, ChangesOfLevel>>;

interface FieldsOnLevels {
  readonly same: readonly string[];
  readonly changeable: readonly string[];
}

/** The floor and the picture on the TV come from the ones that are the same. */
const OBJECT: FieldsOnLevels = {
  same: ['id', 'look', 'sign', 'signWhen', 'decor', 'tiles', 'blocks', 'completeFlag', 'takesWhen'],
  changeable: [
    ...['useFrom', 'rules', 'name', 'closeUps', 'openWhen', 'lastWhen'],
    ...['waitsFor', 'completeMessage', 'wrongMessage', 'tooEarlyMessage'],
  ],
};
const PLATE_GROUP: FieldsOnLevels = {
  same: ['id', 'tiles', 'flag', 'shinesWhen'],
  changeable: ['needed', 'way', 'message'],
};
const ITEM: FieldsOnLevels = {
  same: ['id', 'look', 'color', 'tile'],
  changeable: ['name', 'label', 'inRoom'],
};
/** It is in the room on every level, so the room can always be lit. */
const LANTERN: FieldsOnLevels = {
  same: [...ITEM.same, ...ITEM.changeable],
  changeable: ['radius'],
};

/** Everything in the room that a level can change by its id. */
interface IdsOfRoom {
  readonly objects: readonly string[];
  readonly plates: readonly string[];
  /** Also of the items that are not in the room on Normal. */
  readonly items: readonly string[];
  /** Also one of `items`; `undefined` = the room has none. */
  readonly lantern: string | undefined;
}

/**
 * Checks only where the changes are; what is in them is checked together with the room. `undefined` = no changes.
 * Throws an `Error` that names the place and the problem.
 */
export function readLevels(value: unknown, ids: IdsOfRoom): LevelChanges {
  const levels = value === undefined ? {} : readFields(value, 'levels', OTHER_LEVELS);
  const read = (level: OtherLevel): ChangesOfLevel =>
    readLevel(levels[level] === undefined ? {} : levels[level], `levels.${level}`, ids);
  return { easy: read('easy'), hard: read('hard') };
}

function readLevel(value: unknown, place: string, ids: IdsOfRoom): ChangesOfLevel {
  const { drawnCodes, plates = {}, items = {}, ...objects } = readAnyFields(value, place);
  return {
    objects: readById(objects, place, (id, idPlace) => {
      if (!ids.objects.includes(id)) throw new Error(`${idPlace} is not an object of the room`);
      return OBJECT;
    }),
    drawnCodes,
    plates: readById(readAnyFields(plates, `${place}.plates`), `${place}.plates`, (id, idPlace) => {
      if (!ids.plates.includes(id)) throw new Error(`${idPlace} is not a group of plates of the room`);
      return PLATE_GROUP;
    }),
    items: readById(readAnyFields(items, `${place}.items`), `${place}.items`, (id, idPlace) => {
      if (!ids.items.includes(id)) throw new Error(`${idPlace} is not an item of the room`);
      return id === ids.lantern ? LANTERN : ITEM;
    }),
  };
}

/** `fieldsOf` refuses an unknown id. */
function readById(
  all: Fields,
  place: string,
  fieldsOf: (id: string, place: string) => FieldsOnLevels,
): Map<string, Fields> {
  return new Map(
    Object.entries(all).map(([id, changes]) => {
      const idPlace = `${place}.${id}`;
      return [id, readChanges(changes, idPlace, fieldsOf(id, idPlace))];
    }),
  );
}

function readChanges(value: unknown, place: string, { same, changeable }: FieldsOnLevels): Fields {
  const changes = readAnyFields(value, place);
  const fixed = same.find((field) => Object.hasOwn(changes, field));
  if (fixed !== undefined) throw new Error(`${place}.${fixed} must be the same on every level`);
  return readFields(changes, place, changeable);
}

function readAnyFields(value: unknown, place: string): Fields {
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  return value;
}

/** The raw room, whose Normal is already checked, with the changes of one level. */
export function withChanges(
  room: Fields,
  { objects, drawnCodes = room.drawnCodes, plates, items }: ChangesOfLevel,
): Fields {
  return {
    ...room,
    objects: changeById(room.objects, objects),
    drawnCodes,
    plates: room.plates && changeById(room.plates, plates),
    items: room.items && changeById(room.items, items),
  };
}

function changeById(all: unknown, changes: ReadonlyMap<string, Fields>): Fields[] {
  return (all as Fields[]).map((one) => ({ ...one, ...changes.get(one.id as string) }));
}
