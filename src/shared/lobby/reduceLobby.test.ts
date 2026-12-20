import { describe, expect, it } from 'vitest';
import { ELF_IDS, type ElfId } from './elves';
import { LEVELS, type Level } from './level';
import {
  canStart,
  createLobby,
  joinLobby,
  leaveLobby,
  markAbsent,
  type LobbyState,
  type SavedGameOffer,
} from './lobby';
import { reduceLobby, type LobbyAction } from './reduceLobby';

const room = 'MRÓZ';

function join(state: LobbyState, name: string): LobbyState {
  const result = joinLobby(state, { room, name });
  if (!result.ok) throw new Error(`join refused: ${result.code}`);
  return result.state;
}

/** Players get the ids p1, p2, … in this order. */
const lobbyOf = (...names: string[]): LobbyState => names.reduce(join, createLobby(room));

const choose = (elf: ElfId): LobbyAction => ({ t: 'chooseElf', elf });
const ready: LobbyAction = { t: 'ready', ready: true };
const notReady: LobbyAction = { t: 'ready', ready: false };
const start: LobbyAction = { t: 'start' };
const playOn: LobbyAction = { t: 'chooseGame', playOn: true };
const fromStart: LobbyAction = { t: 'chooseGame', playOn: false };
const level = (chosen: Level): LobbyAction => ({ t: 'chooseLevel', level: chosen });

/** Runs the actions one after another; every one must be accepted. */
function run(state: LobbyState, ...steps: [string, LobbyAction][]): LobbyState {
  return steps.reduce((current, [id, action]) => {
    const result = reduceLobby(current, id, action);
    if (!result.ok) throw new Error(`${action.t} of ${id} refused: ${result.code}`);
    return result.state;
  }, state);
}

const code = (state: LobbyState, id: string | undefined, action: LobbyAction): string => {
  const result = reduceLobby(state, id, action);
  return result.ok ? 'ok' : result.code;
};

const player = (state: LobbyState, id: string) => state.players.find((p) => p.id === id);

/** Ola (p1, host) is a ready Strongman, Kuba (p2) a ready Tiny. */
const bothReady = (): LobbyState =>
  run(
    lobbyOf('Ola', 'Kuba'),
    ['p1', choose('strongman')],
    ['p2', choose('tiny')],
    ['p1', ready],
    ['p2', ready],
  );
const started = (): LobbyState => run(bothReady(), ['p1', start]);

const offer: SavedGameOffer = {
  nextRoom: { pl: 'Kotłownia', en: 'Boiler Room' },
  level: 'hard',
  playOn: true,
};
/** The same two, with a game on Hard that can be played on. */
const withSave = (): LobbyState => ({ ...bothReady(), level: 'hard', savedGame: offer });

describe('chooseElf', () => {
  it('gives a free elf', () => {
    const state = run(lobbyOf('Ola', 'Kuba'), ['p2', choose('tiny')]);
    expect(player(state, 'p2')).toEqual({
      id: 'p2',
      name: 'Kuba',
      elf: 'tiny',
      ready: false,
      absentSince: null,
    });
    expect(player(state, 'p1')?.elf).toBeNull();
  });

  it('frees the old elf when the player takes another one', () => {
    const state = run(lobbyOf('Ola', 'Kuba'), ['p1', choose('strongman')], ['p1', choose('keenEar')]);
    expect(player(state, 'p1')?.elf).toBe('keenEar');
    expect(code(state, 'p2', choose('strongman'))).toBe('ok');
  });

  it('refuses an elf of somebody else; the loser of a race keeps what they had', () => {
    const state = run(lobbyOf('Ola', 'Kuba', 'Ala'), ['p1', choose('strongman')], ['p2', choose('tiny')]);
    for (const id of ['p2', 'p3']) {
      expect(reduceLobby(state, id, choose('strongman'))).toEqual({ ok: false, code: 'elfTaken' });
    }
    expect(player(state, 'p2')?.elf).toBe('tiny');
    expect(player(state, 'p3')?.elf).toBeNull();
  });

  it('refuses the elf of an absent player', () => {
    const state = run(lobbyOf('Ola', 'Kuba'), ['p1', choose('strongman')]);
    expect(code(markAbsent(state, 'p1', 0), 'p2', choose('strongman'))).toBe('elfTaken');
  });

  it('lets six players take all six elves', () => {
    const steps = ELF_IDS.map((elf, i): [string, LobbyAction] => [`p${i + 1}`, choose(elf)]);
    const state = run(lobbyOf('A', 'B', 'C', 'D', 'E', 'F'), ...steps);
    expect(state.players.map((p) => p.elf)).toEqual([...ELF_IDS]);
  });

  it('gives a free elf again after its player leaves', () => {
    const state = run(lobbyOf('Ola', 'Kuba'), ['p1', choose('strongman')]);
    expect(code(leaveLobby(state, 'p1'), 'p2', choose('strongman'))).toBe('ok');
  });
});

describe('ready', () => {
  it('is set and taken back, and the elf stays', () => {
    const on = run(lobbyOf('Ola'), ['p1', choose('strongman')], ['p1', ready]);
    expect(player(on, 'p1')).toMatchObject({ elf: 'strongman', ready: true });
    expect(player(run(on, ['p1', notReady]), 'p1')).toMatchObject({ elf: 'strongman', ready: false });
  });
});

describe('start', () => {
  it.each([2, 6])('starts the game of %i ready players', (count) => {
    const ids = ELF_IDS.slice(0, count).map((elf, i) => ({ elf, id: `p${i + 1}` }));
    const lobby = lobbyOf(...ids.map(({ id }) => id));
    const steps = ids.flatMap(({ id, elf }): [string, LobbyAction][] => [
      [id, choose(elf)],
      [id, ready],
    ]);
    const before = run(lobby, ...steps);
    expect(run(before, ['p1', start])).toEqual({ ...before, started: true });
  });

  it('comes too late when somebody has just joined or stopped being ready', () => {
    expect(code(join(bothReady(), 'Ala'), 'p1', start)).toBe('cannotStart');
    expect(code(run(bothReady(), ['p2', notReady]), 'p1', start)).toBe('cannotStart');
  });

  it('is possible for the next host after the first one leaves', () => {
    const three = run(join(bothReady(), 'Ala'), ['p3', choose('keenEar')], ['p3', ready]);
    expect(code(three, 'p2', start)).toBe('notAllowed');
    expect(code(leaveLobby(three, 'p1'), 'p2', start)).toBe('ok');
    expect(code(markAbsent(three, 'p1', 0), 'p2', start)).toBe('ok');
  });

  it('is possible with an absent player only when they are ready', () => {
    expect(code(markAbsent(bothReady(), 'p2', 0), 'p1', start)).toBe('ok');
    const notReadyKuba = run(bothReady(), ['p2', notReady]);
    expect(code(markAbsent(notReadyKuba, 'p2', 0), 'p1', start)).toBe('cannotStart');
  });
});

describe('chooseLevel', () => {
  it.each(LEVELS)('sets %s, and changes nothing else', (chosen) => {
    const before = { ...bothReady(), level: chosen === 'hard' ? ('easy' as const) : ('hard' as const) };
    const after = run(before, ['p1', level(chosen)]);
    expect(after).toEqual({ ...before, level: chosen });
    expect(canStart(after)).toBe(true);
  });

  it('is possible while others are still choosing, and before the host is ready', () => {
    expect(run(lobbyOf('Ola', 'Kuba'), ['p1', level('easy')]).level).toBe('easy');
  });

  it('stays when the host is lost, and only the next host can change it', () => {
    const hard = run(bothReady(), ['p1', level('hard')]);
    const without = markAbsent(hard, 'p1', 0);
    expect(without.level).toBe('hard');
    expect(run(without, ['p2', level('easy')]).level).toBe('easy');
    expect(code(without, 'p1', level('easy'))).toBe('notAllowed');
  });

  it('stays through Start', () => {
    expect(run(bothReady(), ['p1', level('hard')], ['p1', start])).toMatchObject({
      started: true,
      level: 'hard',
    });
  });
});

describe('chooseGame', () => {
  it('from the start is on Normal, and nobody stops being ready', () => {
    const after = run(withSave(), ['p1', fromStart]);
    expect(after).toEqual({ ...withSave(), level: 'normal', savedGame: { ...offer, playOn: false } });
    expect(canStart(after)).toBe(true);
    expect(run(after, ['p1', level('easy')], ['p1', start])).toMatchObject({ started: true, level: 'easy' });
  });

  it('back to playing on has the saved level, and forgets the one chosen meanwhile', () => {
    const back = run(withSave(), ['p1', fromStart], ['p1', level('easy')], ['p1', playOn]);
    expect(back).toEqual(withSave());
    expect(run(back, ['p1', fromStart]).level).toBe('normal');
  });

  it('belongs to the next host when the first one is lost', () => {
    const without = markAbsent(run(withSave(), ['p1', fromStart]), 'p1', 0);
    expect(code(without, 'p1', playOn)).toBe('notAllowed');
    expect(run(without, ['p2', playOn])).toMatchObject({ level: 'hard', savedGame: offer });
  });

  it('leaves no other level while the saved game is played on, also not the same one', () => {
    for (const chosen of LEVELS) {
      expect(reduceLobby(withSave(), 'p1', level(chosen))).toEqual({ ok: false, code: 'notAllowed' });
    }
  });
});

describe('the order of checks', () => {
  const alone = run(lobbyOf('Ola'), ['p1', choose('strongman')], ['p1', ready]);

  it.each<[string, LobbyState, string | undefined, LobbyAction, string]>([
    ['chooseElf: not joined, also after start', started(), undefined, choose('keenEar'), 'notAllowed'],
    ['chooseElf: an id that has left', bothReady(), 'p9', choose('keenEar'), 'notAllowed'],
    ['chooseElf: started before ready', started(), 'p1', choose('keenEar'), 'gameStarted'],
    ['chooseElf: ready before taken', bothReady(), 'p1', choose('tiny'), 'notAllowed'],
    ['chooseElf: ready, a free elf', bothReady(), 'p1', choose('keenEar'), 'notAllowed'],
    ['ready: not joined, also after start', started(), undefined, ready, 'notAllowed'],
    ['ready: started', started(), 'p1', notReady, 'gameStarted'],
    ['ready: without an elf', lobbyOf('Ola'), 'p1', ready, 'notAllowed'],
    ['ready: false without an elf', lobbyOf('Ola'), 'p1', notReady, 'ok'],
    ['start: not joined, also after start', started(), undefined, start, 'notAllowed'],
    ['start: a second one', started(), 'p1', start, 'gameStarted'],
    ['start: started before not the host', started(), 'p2', start, 'gameStarted'],
    ['start: not the host', bothReady(), 'p2', start, 'notAllowed'],
    ['start: not the host before not ready', lobbyOf('Ola', 'Kuba'), 'p2', start, 'notAllowed'],
    ['chooseLevel: not joined', bothReady(), undefined, level('hard'), 'notAllowed'],
    ['chooseLevel: not joined, also after start', started(), undefined, level('hard'), 'notAllowed'],
    ['chooseLevel: started', started(), 'p1', level('hard'), 'gameStarted'],
    ['chooseLevel: started before not the host', started(), 'p2', level('hard'), 'gameStarted'],
    ['chooseLevel: not the host', bothReady(), 'p2', level('hard'), 'notAllowed'],
    ['chooseLevel: not the host, the same level', bothReady(), 'p2', level('normal'), 'notAllowed'],
    ['chooseGame: not joined', withSave(), undefined, fromStart, 'notAllowed'],
    ['chooseGame: not joined, also after start', started(), undefined, fromStart, 'notAllowed'],
    ['chooseGame: started, also without a saved game', started(), 'p1', fromStart, 'gameStarted'],
    ['chooseGame: started before not the host', started(), 'p2', playOn, 'gameStarted'],
    ['chooseGame: not the host', withSave(), 'p2', fromStart, 'notAllowed'],
    ['chooseGame: not the host, the same choice', withSave(), 'p2', playOn, 'notAllowed'],
    ['chooseGame: no saved game', bothReady(), 'p1', playOn, 'notAllowed'],
    ['chooseGame: no saved game, from the start', bothReady(), 'p1', fromStart, 'notAllowed'],
    ['start: alone', alone, 'p1', start, 'cannotStart'],
    ['start: nobody ready', lobbyOf('Ola', 'Kuba'), 'p1', start, 'cannotStart'],
  ])('%s', (_case, state, id, action, expected) => {
    expect(code(state, id, action)).toBe(expected);
  });
});

describe('the state object', () => {
  it.each<[string, LobbyState, LobbyAction]>([
    ['the own elf', run(lobbyOf('Ola'), ['p1', choose('tiny')]), choose('tiny')],
    ['ready', bothReady(), ready],
    ['not ready', lobbyOf('Ola'), notReady],
    ['the level', bothReady(), level('normal')],
    ['playing on', withSave(), playOn],
    ['the start', run(withSave(), ['p1', fromStart], ['p1', level('easy')]), fromStart],
  ])('is the same after repeating %s', (_case, state, action) => {
    const result = reduceLobby(state, 'p1', action);
    expect(result.ok && result.state).toBe(state);
  });

  it('is never changed in place', () => {
    const before = bothReady();
    const frozen: LobbyState = Object.freeze({
      ...before,
      players: Object.freeze(before.players.map((p) => Object.freeze({ ...p }))),
    });
    run(frozen, ['p1', notReady], ['p1', choose('keenEar')]);
    run(frozen, ['p1', level('hard')]);
    run(frozen, ['p1', start]);
    expect(frozen).toEqual(before);
  });
});
