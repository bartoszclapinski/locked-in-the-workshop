import type { FactoryView, RoomState } from './factoryView';
import { fitName } from './fitName';
import { WIDTH } from './screen';

// The cross-section of the factory. No position depends on the language, so switching it cannot move the elves.

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

export interface FactoryText {
  readonly text: string;
  readonly size: number;
  readonly bold: boolean;
  /** The middle of a centred text, otherwise its left edge. */
  readonly x: number;
  readonly centerY: number;
  readonly centered: boolean;
}

export interface FactoryRoom {
  readonly state: RoomState;
  readonly box: Box;
  readonly name: FactoryText;
  /** Counted from 0, the lowest one. */
  readonly floor: number;
  /** Where the feet in the middle of the group are when the elves stand here. */
  readonly feet: Point;
  /** The centre of the ✓; only in a finished room. */
  readonly tick: Point | null;
}

export interface FactoryFloor {
  readonly box: Box;
  readonly name: FactoryText;
  /** The part under the names of the rooms and above the ground, where the elves can be. */
  readonly free: Box;
}

export interface FactoryLayout {
  readonly title: FactoryText;
  readonly sentence: FactoryText;
  readonly house: Box;
  /** The left eaves, the peak and the right eaves. */
  readonly roof: readonly Point[];
  /** From the lowest one. */
  readonly floors: readonly FactoryFloor[];
  /** In the order of play. */
  readonly rooms: readonly FactoryRoom[];
  /** From every floor to the one above it; the whole height of both. */
  readonly stairs: readonly Box[];
  /** The ground of every floor, with a hole where the stairs come up. */
  readonly slabs: readonly Box[];
}

const HOUSE = { x: 224, width: 1016, top: 160, bottom: 640 };
const MAX_FLOOR_HEIGHT = 160;
/** On both sides of the rooms. */
const STAIRS_WIDTH = 112;
const ROOF = { height: 56, eaves: 20 };
const SLAB = 8;
/** From the ceiling to the place of the elves. */
const NAME_HEIGHT = 38;
/** Between the ceiling and a room. */
const ROOM_TOP = 4;
/** Between a room and its neighbour, and between its edge and its name. */
const ROOM_GAP = 12;
const TEXT_SIZE = 24;
const FLOOR_NAME = { x: 40, maxWidth: 176 };
const TITLE = { x: 72, centerY: 89, size: 44 };
const SENTENCE = { centerY: 678, sizes: [28, TEXT_SIZE], maxWidth: 1136 };
export const TICK_RADIUS = 14;
const TICK_INSET = 22;

/** The elves with the arrow above them, measured from the feet. An elf is the 60×78 drawing, whose feet are at y = 73. */
export const GROUP = {
  scale: 0.6,
  /** From one elf to the next one. */
  step: 18,
  /** Half of the visible width of an elf. */
  halfElf: 9,
  elfHeight: 44,
  /** With the arrow. */
  height: 66,
  /** The shadow. */
  belowFeet: 3,
};

/** Where the elves stand in the group, in joining order: from its middle to the feet of each. */
export function groupPlaces(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * GROUP.step);
}

type Measure = (text: string, size: number, bold: boolean) => number;

export function factoryLayout(view: FactoryView, measure: Measure): FactoryLayout {
  const floorHeight = Math.min(MAX_FLOOR_HEIGHT, (HOUSE.bottom - HOUSE.top) / view.floors.length);
  const floorBox = (f: number): Box => {
    const y = HOUSE.bottom - (f + 1) * floorHeight;
    return { x: HOUSE.x, y, width: HOUSE.width, height: floorHeight };
  };
  const { y: top } = floorBox(view.floors.length - 1);
  const stairs = view.floors.slice(1).map((_, f): Box => ({
    x: goesRight(f) ? HOUSE.x + HOUSE.width - STAIRS_WIDTH : HOUSE.x,
    y: floorBox(f + 1).y,
    width: STAIRS_WIDTH,
    height: 2 * floorHeight,
  }));
  return {
    title: {
      ...{ text: view.title, size: TITLE.size, bold: true },
      ...{ x: TITLE.x, centerY: TITLE.centerY, centered: false },
    },
    sentence: {
      ...fitText(view.sentence, SENTENCE.maxWidth, SENTENCE.sizes, true, measure),
      ...{ x: WIDTH / 2, centerY: SENTENCE.centerY, centered: true },
    },
    house: { x: HOUSE.x, y: top, width: HOUSE.width, height: HOUSE.bottom - top },
    roof: [
      { x: HOUSE.x - ROOF.eaves, y: top },
      { x: HOUSE.x + HOUSE.width / 2, y: top - ROOF.height },
      { x: HOUSE.x + HOUSE.width + ROOF.eaves, y: top },
    ],
    floors: view.floors.map(({ name }, f) => floorOf(name, floorBox(f), measure)),
    rooms: view.floors.flatMap(({ rooms }, f) => roomsOf(rooms, f, floorBox(f), measure)),
    stairs,
    slabs: view.floors.map((_, f) => slabOf(floorBox(f), stairs[f - 1])),
  };
}

/** On the lowest floor the way goes to the right, on the next one back, and so on. */
const goesRight = (floor: number): boolean => floor % 2 === 0;

function fitText(text: string, maxWidth: number, sizes: readonly number[], bold: boolean, measure: Measure) {
  return { ...fitName(text, maxWidth, sizes, (one, size) => measure(one, size, bold)), bold };
}

function floorOf(name: string, box: Box, measure: Measure): FactoryFloor {
  return {
    box,
    name: {
      ...fitText(name, FLOOR_NAME.maxWidth, [TEXT_SIZE], false, measure),
      ...{ x: FLOOR_NAME.x, centerY: box.y + box.height / 2, centered: false },
    },
    free: { ...box, y: box.y + NAME_HEIGHT, height: box.height - NAME_HEIGHT - SLAB },
  };
}

function roomsOf(
  rooms: FactoryView['floors'][number]['rooms'],
  floor: number,
  { y, height }: Box,
  measure: Measure,
): FactoryRoom[] {
  const width = (HOUSE.width - 2 * STAIRS_WIDTH) / rooms.length;
  return rooms.map(({ name, state }, i) => {
    const fromLeft = goesRight(floor) ? i : rooms.length - 1 - i;
    const middle = HOUSE.x + STAIRS_WIDTH + (fromLeft + 0.5) * width;
    const box: Box = {
      ...{ x: middle - (width - ROOM_GAP) / 2, y: y + ROOM_TOP },
      ...{ width: width - ROOM_GAP, height: height - ROOM_TOP - SLAB },
    };
    const ground = y + height - SLAB;
    return {
      ...{ state, box, floor },
      name: {
        ...fitText(name, box.width - ROOM_GAP, [TEXT_SIZE], true, measure),
        ...{ x: middle, centerY: y + (ROOM_TOP + NAME_HEIGHT) / 2, centered: true },
      },
      feet: { x: middle, y: ground - GROUP.belowFeet },
      tick: state === 'finished' ? { x: box.x + box.width - TICK_INSET, y: ground - TICK_INSET } : null,
    };
  });
}

/** `stairs` come up from the floor below. */
function slabOf({ x, y, width, height }: Box, stairs: Box | undefined): Box {
  const hole = stairs?.width ?? 0;
  const left = stairs?.x === x ? x + hole : x;
  return { x: left, y: y + height - SLAB, width: width - hole, height: SLAB };
}
