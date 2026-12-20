import type { TvRoomInfo } from './tvView';

/** For tests that do not look at the place of the room on the list: the first room, with a name of both languages. */
export const TEST_PLACE = { number: 1, name: { pl: 'Pokój testowy', en: 'Test room' } } as const;

/** The last room of the adventure, not saved, at the moment 0: a room opened later has the time 0. */
export const TEST_ROOM_INFO: TvRoomInfo = { ...TEST_PLACE, now: 0 };
