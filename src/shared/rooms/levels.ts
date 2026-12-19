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
}
export type LevelChanges = Readonly<Record<OtherLevel, ChangesOfLevel>>;

/** The floor and the picture on the TV come from these. */
const SAME_ON_EVERY_LEVEL = ['id', 'look', 'tiles', 'blocks'];
const CHANGEABLE = ['useFrom', 'rules', 'name', 'closeUps', 'openWhen', 'lastWhen'];

/**
 * Checks only where the changes are; what is in them is checked together with the room. `undefined` = no changes. Throws
 * an `Error` that names the place and the problem.
 */
export function readLevels(value: unknown, ids: readonly string[]): LevelChanges {
  const levels = value === undefined ? {} : readFields(value, 'levels', OTHER_LEVELS);
  return { easy: readLevel(levels, 'easy', ids), hard: readLevel(levels, 'hard', ids) };
}

function readLevel(levels: Fields, level: OtherLevel, ids: readonly string[]): ChangesOfLevel {
  const place = `levels.${level}`;
  if (levels[level] === undefined) return { objects: new Map(), drawnCodes: undefined };
  const { drawnCodes, ...objects } = readAnyFields(levels[level], place);
  const changes = new Map(
    Object.entries(objects).map(([id, changes]) => {
      if (!ids.includes(id)) throw new Error(`${place}.${id} is not an object of the room`);
      return [id, readChanges(changes, `${place}.${id}`)];
    }),
  );
  return { objects: changes, drawnCodes };
}

function readChanges(value: unknown, place: string): Fields {
  const changes = readAnyFields(value, place);
  const fixed = SAME_ON_EVERY_LEVEL.find((field) => Object.hasOwn(changes, field));
  if (fixed !== undefined) throw new Error(`${place}.${fixed} must be the same on every level`);
  return readFields(changes, place, CHANGEABLE);
}

function readAnyFields(value: unknown, place: string): Fields {
  if (!isFields(value)) throw new Error(`${place} must be an object`);
  return value;
}

/** The raw room, whose Normal is already checked, with the changes of one level. */
export function withChanges(room: Fields, { objects, drawnCodes = room.drawnCodes }: ChangesOfLevel): Fields {
  const changed = (room.objects as Fields[]).map((object) => ({
    ...object,
    ...objects.get(object.id as string),
  }));
  return { ...room, objects: changed, drawnCodes };
}
