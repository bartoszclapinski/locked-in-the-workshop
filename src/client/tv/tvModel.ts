import { FILM_MS } from '../../shared/game/film';
import type { TvView } from '../../shared/game/tvView';
import type { ServerMessage } from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';
import { currentFeedings, feedingsAfter, type Feeding } from './feedings';

export type LobbyInfo = Extract<ServerMessage, { t: 'lobbyInfo' }>;

export interface TvModel {
  readonly status: ConnectionStatus;
  /** The last one received; stays on screen while disconnected. `null` before the first. */
  readonly lobby: LobbyInfo | null;
  /** The started game; `null` in the lobby. Also stays on screen while disconnected. */
  readonly game: TvView | null;
  /** Those that the TV still tells about, the newest at the end. */
  readonly feedings: readonly Feeding[];
  /**
   * When the open room opened, on the clock of `applyMessage`; `null` without an open room. The clock of the server is
   * never compared with it: only the time in the view is.
   */
  readonly openedAt: number | null;
  /** When the film began, on the clock of `applyMessage`; `null` = no film, so an ending shows its results. */
  readonly filmStartedAt: number | null;
  /** The page is open on the laptop and its browser is not in full screen. */
  readonly remindsOfFullScreen: boolean;
  /** `none` = no Web Audio; `starting` = the first moment, before the browser says whether it allows sound. */
  readonly sound: SoundStatus;
  /** The setting of the key M. */
  readonly musicOn: boolean;
  /** The note after M, until `until` on the clock of the page; `null` = none. */
  readonly musicNote: MusicNote | null;
}

export type SoundStatus = 'none' | 'starting' | 'locked' | 'on';

export interface MusicNote {
  readonly on: boolean;
  readonly until: number;
}

export const initialTvModel: TvModel = {
  ...{ status: 'connecting', lobby: null, game: null },
  ...{ feedings: [], openedAt: null, filmStartedAt: null, remindsOfFullScreen: false },
  ...{ sound: 'starting', musicOn: true, musicNote: null },
};

export function applyStatus(model: TvModel, status: ConnectionStatus): TvModel {
  return { ...model, status };
}

/** `now` is the time of the message, on any clock that only goes forward. */
export function applyMessage(model: TvModel, msg: ServerMessage, now: number): TvModel {
  switch (msg.t) {
    case 'lobbyInfo':
      return { ...model, lobby: msg, game: null, feedings: [], openedAt: null, filmStartedAt: null };
    case 'tvView':
      return {
        ...{ ...model, game: msg, feedings: feedingsAfter(model.feedings, model.game, msg, now) },
        openedAt: openedAt(model, msg, now),
        filmStartedAt: filmStart(model, msg, now),
      };
    default:
      return model;
  }
}

/**
 * A message is never early, so the earliest moment is the most exact one, and a late view never makes the time go back.
 * Another room, also the same one played again after the lobby or the map, begins at its own moment.
 */
function openedAt({ game, openedAt }: TvModel, view: TvView, now: number): number | null {
  if (view.scene !== 'room') return null;
  const candidate = now - view.elapsedMs;
  const isSameRoom = game?.scene === 'room' && game.room.id === view.room.id && openedAt !== null;
  return isSameRoom ? Math.min(openedAt, candidate) : candidate;
}

/** Only live, when the TV has shown the last room; a reload never hides the times behind a film. */
function filmStart({ game, filmStartedAt }: TvModel, view: TvView, now: number): number | null {
  if (view.scene !== 'roomDone' || view.ending === null) return null;
  const isLive = game?.scene === 'room' && game.room.id === view.room.id;
  return isLive ? now : filmStartedAt;
}

/** The same model until the film is over. */
export function withoutOldFilm(model: TvModel, now: number): TvModel {
  const { filmStartedAt } = model;
  return filmStartedAt === null || now - filmStartedAt < FILM_MS ? model : { ...model, filmStartedAt: null };
}

/** The same model when no sentence about a feeding has ended. */
export function withoutOldFeedings(model: TvModel, now: number): TvModel {
  const feedings = currentFeedings(model.feedings, now);
  return feedings.length === model.feedings.length ? model : { ...model, feedings };
}

/** The same model when the sound stays as it is. */
export function withSound(model: TvModel, sound: SoundStatus): TvModel {
  return model.sound === sound ? model : { ...model, sound };
}

/** How long the note after M stays. */
export const MUSIC_NOTE_MS = 2000;

/** The music after M, with its note; `now` on the clock of the page. */
export function withMusic(model: TvModel, on: boolean, now: number): TvModel {
  return { ...model, musicOn: on, musicNote: { on, until: now + MUSIC_NOTE_MS } };
}

/** The same model while the note lasts, or when there is none. */
export function withoutOldMusicNote(model: TvModel, now: number): TvModel {
  return model.musicNote === null || model.musicNote.until > now ? model : { ...model, musicNote: null };
}
