import { spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { normalizeRoomCode } from '../shared/lobby/roomCode';
import { MAX_SEED } from '../shared/rooms/drawnCodes';
import { codeIn } from '../shared/rooms/testCodes';
import { loadRoomCodes } from './roomCodesFile';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { SAVES_DIR } from './saves';
import { choose, pressAction, ready, receive, send, start } from './testPlayers';
import { connect, type TestClient } from './wsTestClient';

interface Run {
  code: number | null;
  stdout: string;
  stderr: string;
}

const children: ReturnType<typeof spawn>[] = [];
const folders: string[] = [];
afterEach(() => {
  for (const child of children.splice(0)) child.kill();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

/** A folder with an adventure that ends with the Packing Room. */
function packingRoomFolder(): string {
  const dir = mkdtempSync(join(tmpdir(), 'adventure-'));
  folders.push(dir);
  mkdirSync(join(dir, 'rooms'));
  cpSync(join(ROOMS_DIR, 'packing-room-v1.json'), join(dir, 'rooms', 'packing-room-v1.json'));
  const name = { pl: 'Nazwa', en: 'Name' };
  const floors = [{ name, rooms: [{ id: 'packing-room-v1', name }] }];
  writeFileSync(join(dir, 'adventure.json'), JSON.stringify({ floors }));
  return dir;
}

function emptyFolder(): string {
  const dir = mkdtempSync(join(tmpdir(), 'saves-'));
  folders.push(dir);
  return dir;
}

/**
 * Never with the saves of the family: every run has its own empty folder, unless `env` has another one or `undefined`.
 * Runs the real entry point with `tsx`; resolves on exit or once stdout matches `until`.
 */
function runMain(env: Record<string, string | undefined>, until?: RegExp): Promise<Run> {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server/main.ts'], {
    env: { ...process.env, SAVES_DIR: emptyFolder(), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  const run: Run = { code: null, stdout: '', stderr: '' };
  return new Promise((resolve) => {
    child.stdout?.on('data', (chunk) => {
      run.stdout += String(chunk);
      if (until?.test(run.stdout)) resolve(run);
    });
    child.stderr?.on('data', (chunk) => (run.stderr += String(chunk)));
    child.on('exit', (code) => {
      run.code = code;
      resolve(run);
    });
  });
}

function occupyPort(): Promise<Server> {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '0.0.0.0', () => resolve(server));
  });
}

const THREE_ROOMS = 'tests/adventures/three-rooms';
const STARTED = /listening on port \d+[^]*Room code/;
const portOf = ({ stdout }: Run): number => Number(/listening on port (\d+)/.exec(stdout)?.[1]);

/** Two players complete the first of the test rooms; `onResult` is called at once with the frame of the result. */
async function completeCellar(port: number, onResult: (raw: string) => void): Promise<void> {
  const tv = await connect(port, '/ws?role=tv');
  const { room } = await receive(tv, 'lobbyInfo');
  const phones: TestClient[] = [];
  for (const [name, elf] of [
    ['Ola', 'strongman'],
    ['Kuba', 'tiny'],
  ] as const) {
    const phone = await connect(port, '/ws?role=phone');
    send(phone, { t: 'join', room: normalizeRoomCode(room), name });
    choose(phone, elf);
    ready(phone);
    phones.push(phone);
  }
  const [ola] = phones;
  if (!ola) throw new Error('no players');
  await receive(ola, 'phoneView', ({ canStart }) => canStart);
  start(ola);
  await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
  const result = new Promise<void>((resolve) => {
    tv.socket.on('message', (data) => {
      if (!String(data).includes('"roomDone"')) return;
      onResult(String(data));
      resolve();
    });
  });
  for (const step of [{ t: 'action' }, { t: 'keypad', digits: '38' }]) send(ola, step);
  await pressAction(ola);
  await result;
  for (const { socket } of [tv, ...phones]) socket.terminate();
}

describe('the saved game', () => {
  it('survives a process that is killed at the first frame with the result', async () => {
    const saves = emptyFolder();
    const env = { PORT: '0', ADVENTURE_DIR: THREE_ROOMS, SAVES_DIR: saves };
    const first = await runMain(env, STARTED);
    const child = children.at(-1);
    await completeCellar(portOf(first), () => child?.kill('SIGKILL'));
    await expect
      .poll(() => child?.killed === true && (child.exitCode ?? child.signalCode) !== null)
      .toBe(true);
    const { room, seed } = JSON.parse(readFileSync(join(saves, 'game.json'), 'utf8')) as {
      room: string;
      seed: number;
    };

    const second = await runMain(env, STARTED);
    const tv = await connect(portOf(second), '/ws?role=tv');
    expect(await tv.next()).toMatchObject({
      ...{ t: 'lobbyInfo', room, level: 'normal' },
      savedGame: { nextRoom: { pl: 'Testowy korytarz', en: 'Test hall' }, playOn: true },
    });
    tv.socket.close();
    expect(second.stdout).toContain(room);
    const printed = [first, second].flatMap(({ stdout, stderr }) => [stdout, stderr]).join('\n');
    expect(printed).not.toContain(String(seed));
  }, 30_000);

  it('that is damaged is explained in one line, and the server runs', async () => {
    const saves = emptyFolder();
    writeFileSync(join(saves, 'game.json'), '{"version":1,"seed":4123456789');
    const run = await runMain({ PORT: '0', SAVES_DIR: saves }, STARTED);
    expect(run.code).toBeNull();
    await expect.poll(() => run.stderr).toContain('cannot be played on: it is not JSON.');
    expect(run.stderr.match(/saved game/g)).toHaveLength(1);
    expect(run.stdout + run.stderr).not.toContain('4123456789');
  }, 15_000);

  it('of the family is not touched by a test adventure without its own folder', async () => {
    const family = () =>
      existsSync(SAVES_DIR)
        ? readdirSync(SAVES_DIR).map((name) => {
            const { size, mtimeMs } = statSync(join(SAVES_DIR, name));
            return { name, size, mtimeMs };
          })
        : null;
    const before = family();
    const env = { PORT: '0', ADVENTURE_DIR: THREE_ROOMS, SAVES_DIR: undefined };
    const run = await runMain(env, STARTED);
    let result = '';
    await completeCellar(portOf(run), (raw) => (result = raw));
    const view = JSON.parse(result) as object;
    expect(view).toMatchObject({ hasNextRoom: true });
    expect(view).not.toHaveProperty('saved');
    expect(family()).toEqual(before);
  }, 15_000);
});

describe('main', () => {
  it('starts with another adventure and says so', async () => {
    const run = await runMain({ PORT: '0', ADVENTURE_DIR: 'tests/adventures/three-rooms' }, /Room code/);
    expect(run.code).toBeNull();
    expect(run.stdout).toContain('Test adventure: tests/adventures/three-rooms');
  }, 15_000);

  it('does not start without the list of rooms', async () => {
    const run = await runMain({ PORT: '0', ADVENTURE_DIR: 'tests/adventures' });
    expect(run.code).toBe(1);
    expect(run.stderr).toMatch(/Cannot load the adventure from .*adventure\.json: ENOENT/);
  }, 15_000);

  it('exits with a readable message when the port is busy', async () => {
    const blocker = await occupyPort();
    const port = (blocker.address() as AddressInfo).port;
    try {
      const run = await runMain({ PORT: String(port) });
      expect(run.code).toBe(1);
      expect(run.stderr).toContain(`Port ${port} is already in use`);
    } finally {
      blocker.close();
    }
  }, 15_000);

  it('starts in dev mode and says where it listens', async () => {
    const run = await runMain({ PORT: '0' }, /Room code/);
    expect(run.code).toBeNull();
    expect(run.stdout).toMatch(/listening on port \d+/);
    expect(run.stdout).not.toContain('Test adventure');
    expect(run.stdout).not.toContain('GAME_SEED');
  }, 15_000);

  it('rejects an invalid PORT', async () => {
    const run = await runMain({ PORT: 'abc' });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain('PORT must be');
  }, 15_000);

  it('says that the seed is fixed, but not what it is', async () => {
    const run = await runMain({ PORT: '0', GAME_SEED: '4294967295' }, /Room code/);
    expect(run.code).toBeNull();
    expect(run.stdout).toContain('Test codes: GAME_SEED is set, so every game has the same codes.');
    expect(run.stdout + run.stderr).not.toContain('4294967295');
  }, 15_000);

  it('prints neither the code nor the seed during a whole game', async () => {
    const folder = packingRoomFolder();
    const run = await runMain(
      { PORT: '0', GAME_SEED: String(MAX_SEED), ADVENTURE_DIR: folder },
      /listening on port \d+[^]*Room code/,
    );
    const port = Number(/listening on port (\d+)/.exec(run.stdout)?.[1]);
    const code = codeIn(loadRoom('packing-room-v1'), MAX_SEED);
    const tv = await connect(port, '/ws?role=tv');
    const { room } = await receive(tv, 'lobbyInfo');
    const phones: TestClient[] = [];
    for (const [name, elf] of [
      ['Ola', 'keenEar'],
      ['Kuba', 'handyman'],
    ] as const) {
      const phone = await connect(port, '/ws?role=phone');
      send(phone, { t: 'join', room: normalizeRoomCode(room), name });
      choose(phone, elf);
      phones.push(phone);
    }
    const [ola, kuba] = phones;
    if (!ola || !kuba) throw new Error('no players');
    for (let game = 0; game < 2; game++) {
      for (const phone of phones) ready(phone);
      await receive(ola, 'phoneView', ({ canStart }) => canStart);
      start(ola);
      await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
      send(ola, { t: 'move', dir: 'ne' });
      send(ola, { t: 'action' });
      send(ola, { t: 'keypad', digits: code });
      await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.open === true);
      await pressAction(ola);
      for (const phone of phones) await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
      send(ola, { t: 'playAgain' });
      // Before that the server would refuse that Kuba is ready.
      await receive(kuba, 'phoneView', ({ screen }) => screen === 'chooseElf');
    }
    for (const { socket } of [tv, ...phones]) socket.close();
    // The port and the folder are random, so they could have the digits of the code.
    const printed = (run.stdout + run.stderr).replaceAll(folder, '').replaceAll(String(port), '');
    expect(printed).toContain('Room code');
    for (const secret of [code, String(MAX_SEED)]) expect(printed).not.toContain(secret);
  }, 20_000);

  it('rejects an invalid GAME_SEED', async () => {
    const run = await runMain({ PORT: '0', GAME_SEED: '4294967296' });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain('GAME_SEED must be a whole number from 0 to 4294967295.');
    expect(run.stderr).not.toContain('4294967296');
  }, 15_000);

  it('rejects an invalid LAN_IP', async () => {
    const run = await runMain({ PORT: '0', LAN_IP: 'abc' });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain('LAN_IP must be');
  }, 15_000);

  it('draws a room code from the content list and puts LAN_IP and the Vite port in the join address', async () => {
    const run = await runMain({ PORT: '0', LAN_IP: '192.168.1.20' }, /listening on port \d+[^]*Room code/);
    const port = Number(/listening on port (\d+)/.exec(run.stdout)?.[1]);
    const tv = await connect(port, '/ws?role=tv');
    const info = await tv.next();
    tv.socket.close();
    if (info.t !== 'lobbyInfo') throw new Error(`expected lobbyInfo, got ${info.t}`);
    expect(loadRoomCodes()).toContain(info.room);
    expect(info.joinUrl).toBe(`http://192.168.1.20:5173/phone/?room=${normalizeRoomCode(info.room)}`);
  }, 15_000);

  it('warns about a LAN_IP that is not on this laptop, and still starts', async () => {
    // 203.0.113.0/24 is reserved for documentation, so no laptop has it.
    const run = await runMain({ PORT: '0', LAN_IP: '203.0.113.7' }, /Room code/);
    expect(run.code).toBeNull();
    expect(run.stdout).toContain('listening on port');
    // stderr is a separate pipe, so it may arrive a moment after stdout.
    await expect.poll(() => run.stderr).toContain('LAN_IP=203.0.113.7 is not an address of this laptop');
  }, 15_000);
});
