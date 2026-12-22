import type { TvPlateGroup } from '../../shared/game/plates';
import type { TvItem, TvObject, TvPlayer, TvRoom, TvRoomView } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { doneView, sameDone, type DoneView } from './doneView';
import { eatenBy } from './eaten';
import { endingView, type EndingView } from './endingView';
import { factoryView, type FactoryView } from './factoryView';
import { feedLines } from './feedLines';
import { filmView, type FilmView } from './filmView';
import { hudView, type HudView, type RoomClock } from './hudView';
import { lobbyView, type LobbyView } from './lobbyView';
import { plateLines, type PlateLine } from './plateLines';
import { soundLine } from './sound/soundState';
import { strings } from './strings';
import type { TvModel } from './tvModel';

/** Everything in the room that changes; drawn by Phaser and mirrored into the DOM. */
export interface RoomView {
  readonly scene: 'room';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  /** The request to turn on the sound, or the note after M; usually empty. */
  readonly soundLine: string;
  readonly room: TvRoom;
  /** In joining order. */
  readonly players: readonly TvPlayer[];
  readonly objects: readonly TvObject[];
  readonly plates: readonly TvPlateGroup[];
  readonly items: readonly TvItem[];
  /** Only what the lantern lights may be seen; left out = everything. */
  readonly dark?: true;
  /** Who has just been fed with what; above the lines about the plates. */
  readonly feedLines: readonly PlateLine[];
  /** Above the strip, while plates are held. */
  readonly plateLines: readonly PlateLine[];
  /** The card over the room; `null` before the end. */
  readonly done: DoneView | null;
  /** Number, name and safe at the top. */
  readonly hud: HudView;
  /** Where the timer counts from. */
  readonly clock: RoomClock;
}

/** What the TV shows now; `scene` is the key of the Phaser scene that draws it. */
export type TvScreen = LobbyView | RoomView | FactoryView | FilmView | EndingView;

export function tvScreen(model: TvModel, language: Language): TvScreen {
  const { game } = model;
  if (game === null) return lobbyView(model, language);
  const status = model.status === 'connected' ? '' : strings[language][model.status];
  const line = soundLine(model, language);
  if (game.scene === 'map') return factoryView(game, language, status, line);
  const ending = endingView(game, language, status, line);
  if (ending !== null) {
    const { filmStartedAt } = model;
    return filmStartedAt === null ? ending : filmView(game, language, status, line, filmStartedAt);
  }
  return {
    scene: 'room',
    language,
    status,
    soundLine: line,
    room: game.room,
    players: game.players,
    objects: game.objects,
    plates: game.plates,
    items: game.items,
    ...(game.dark === undefined ? {} : { dark: game.dark }),
    feedLines: feedLines(model.feedings, language),
    plateLines: plateLines(game.plates, language),
    done: doneView(game, language),
    hud: hudView(game, language),
    clock: roomClock(model, game),
  };
}

function roomClock({ openedAt }: TvModel, game: TvRoomView): RoomClock {
  if (game.scene === 'roomDone') return { seconds: game.seconds };
  // Every view of an open room sets the moment, so it is there; 0 only keeps the type simple.
  return { openedAt: openedAt ?? 0 };
}

/**
 * Whether the empty room and the shapes of its objects are the same, with the feed in the troughs, the runes in the books
 * and the times on the clocks; only where they stand may differ.
 */
export function sameFurniture(a: RoomView, b: RoomView): boolean {
  return (
    a.room.id === b.room.id &&
    a.objects.length === b.objects.length &&
    a.objects.every((object, i) => {
      const other = b.objects[i];
      return (
        object.id === other?.id &&
        object.open === other.open &&
        object.sign === other.sign &&
        eatenBy(object, a.items).join() === eatenBy(other, b.items).join()
      );
    })
  );
}

/** Whether the plates of the room look the same; a second that has passed does not matter. */
export function samePlates(a: RoomView, b: RoomView): boolean {
  const states = ({ plates }: RoomView) => plates.flatMap((group) => group.plates.map(({ state }) => state));
  return a.room.id === b.room.id && states(a).join() === states(b).join();
}

/** Whether every item is in the same place, and the furniture that could cover it, too. */
export function sameItems(a: RoomView, b: RoomView): boolean {
  const places = ({ room, items, objects }: RoomView) =>
    JSON.stringify([room.id, items, objects.map(({ tiles }) => tiles)]);
  return places(a) === places(b);
}

/** Whether the lines about the feedings and the plates say the same. */
export function sameLines(a: RoomView, b: RoomView): boolean {
  const isSame = (one: readonly PlateLine[], other: readonly PlateLine[]): boolean =>
    one.length === other.length &&
    one.every(({ label, value }, i) => label === other[i]?.label && value === other[i].value);
  return isSame(a.feedLines, b.feedLines) && isSame(a.plateLines, b.plateLines);
}

/** Whether the strip, the card at the end, the language label, the status and the line about the sound look the same; the tiles, the objects, the plates and the items do not matter. */
export function sameTexts(a: RoomView, b: RoomView): boolean {
  return (
    a.language === b.language &&
    a.status === b.status &&
    a.soundLine === b.soundLine &&
    sameDone(a.done, b.done) &&
    a.players.length === b.players.length &&
    a.players.every(({ name, elf, connected }, i) => {
      const other = b.players[i];
      return name === other?.name && elf === other.elf && connected === other.connected;
    })
  );
}
