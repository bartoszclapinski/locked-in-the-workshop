import type { TvObject, TvRoomView, TvView } from '../../../shared/game/tvView';
import { isWithin, type Light } from '../../../shared/game/light';
import type { ObjectLook, ToySign } from '../../../shared/rooms/objects';
import { TOY_SIGNS } from '../../../shared/rooms/objects';
import { lightIn } from '../darkness';

/*
 * What the TV hears when a new view replaces the one before. Spoiler review, kept here on purpose:
 * 1. Every input field except `mistakes` is drawn by the TV: tiles of the elves, `open` and `sign` of the objects, the
 *    scene, `hasNextRoom` and `ending` (roomView.ts, RoomScene.ts, EndingScene.ts).
 * 2. No cue depends on a rule, a flag, a code, a level or the id of a room or an object.
 * 3. A toy cue names only the toy that the picture lights at that moment; the concert tune is fixed.
 * 4. One cue of each kind per view, so no cue repeats a number of times that depends on the state.
 */

export type SoundCue =
  | { readonly kind: 'step' }
  | { readonly kind: 'safe' }
  | { readonly kind: 'door' }
  | { readonly kind: 'mistake' }
  | { readonly kind: 'roomDone' }
  | { readonly kind: 'toy'; readonly toy: ToySign }
  | { readonly kind: 'concert' }
  | { readonly kind: 'strike' }
  | { readonly kind: 'chime' }
  | { readonly kind: 'finale' };

/** What the TV hears when `after` replaces `before`; at most one cue of each kind. Nothing for a first view. */
export function soundCues(before: TvView | null, after: TvView): readonly SoundCue[] {
  if (before === null || before.scene === 'map' || after.scene === 'map') return [];
  if (before.room.id !== after.room.id) return [];
  const pairs = seenPairs(before, after);
  return [
    ...stepCue(before, after),
    ...openingCue(pairs, 'safe'),
    ...openingCue(pairs, 'door'),
    ...mistakeCue(before, after),
    ...endCues(before, after),
    ...toyCues(pairs),
    ...strikeCue(pairs),
    ...chimeCue(pairs),
  ];
}

/** The same object in both views, only where the light of the view after lets the TV draw it. */
interface Pair {
  readonly was: TvObject;
  readonly now: TvObject;
}

function seenPairs(before: TvRoomView, after: TvRoomView): Pair[] {
  const light = lightIn(after);
  return after.objects.flatMap((now, i) => {
    const was = before.objects[i];
    if (was === undefined || was.id !== now.id || !isSeen(now, light)) return [];
    return [{ was, now }];
  });
}

function isSeen({ tiles }: TvObject, light: Light | null): boolean {
  return light === null || tiles.some((tile) => isWithin(light, tile));
}

const opens = ({ was, now }: Pair): boolean => !was.open && now.open;

/** An elf on the floor is drawn on another tile; a nap or leaving the floor is no step. The caps are seen in the dark. */
function stepCue(before: TvRoomView, after: TvRoomView): SoundCue[] {
  const moved = after.players.some(({ id, tile }) => {
    const was = before.players.find((player) => player.id === id)?.tile ?? null;
    return was !== null && tile !== null && (was.x !== tile.x || was.y !== tile.y);
  });
  return moved ? [{ kind: 'step' }] : [];
}

/** A safe or a door is drawn open. */
function openingCue(pairs: readonly Pair[], look: 'safe' | 'door'): SoundCue[] {
  return pairs.some((pair) => pair.now.look === look && opens(pair)) ? [{ kind: look }] : [];
}

/** The only cue that the picture does not show: the public count grew (ADR 0005). */
function mistakeCue(before: TvRoomView, after: TvRoomView): SoundCue[] {
  if (before.scene !== 'room' || after.scene !== 'room') return [];
  return after.mistakes > before.mistakes ? [{ kind: 'mistake' }] : [];
}

/** The result card, or the sleigh of the ending. */
function endCues(before: TvRoomView, after: TvRoomView): SoundCue[] {
  if (before.scene !== 'room' || after.scene !== 'roomDone') return [];
  if (after.ending !== null) return [{ kind: 'finale' }];
  return after.hasNextRoom ? [{ kind: 'roomDone' }] : [];
}

/** A toy starts to shine alone, or several at once: the concert, with its fixed tune. */
function toyCues(pairs: readonly Pair[]): SoundCue[] {
  const lit = pairs.filter((pair) => pair.now.look === 'toy' && opens(pair));
  if (lit.length > 1) return [{ kind: 'concert' }];
  const toy = TOY_SIGNS.find((sign) => sign === lit[0]?.now.sign);
  return toy === undefined ? [] : [{ kind: 'toy', toy }];
}

/** The big clock is drawn with another time, also when it starts to show one. */
function strikeCue(pairs: readonly Pair[]): SoundCue[] {
  const changes = pairs.some(
    ({ was, now }) => now.look === 'bigClock' && now.sign !== undefined && now.sign !== was.sign,
  );
  return changes ? [{ kind: 'strike' }] : [];
}

/** The crank of the tower turns golden: a valve that opens in a room with a big clock. */
function chimeCue(pairs: readonly Pair[]): SoundCue[] {
  const hasBigClock = pairs.some(({ now }) => isLook(now, 'bigClock'));
  return hasBigClock && pairs.some((pair) => isLook(pair.now, 'valve') && opens(pair))
    ? [{ kind: 'chime' }]
    : [];
}

const isLook = (object: TvObject, look: ObjectLook): boolean => object.look === look;
