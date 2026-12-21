import type { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import type { Level } from '../shared/lobby/level';
import type { Adventures } from '../shared/rooms/adventure';
import { codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { openTv, pressAction, rawFrames, ready, readyPlayer, receive, send, start } from './testPlayers';
import { replay, type PhoneFrames } from './testReplay';
import { startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// For tests: a family of six plays its real rooms over real connections.

/** What was sent from one moment on, see `rawFrames`. */
export interface Frames {
  readonly tv: readonly string[];
  readonly phones: PhoneFrames;
}

export class FamilyGame {
  private constructor(
    readonly server: GameServer,
    readonly level: Level,
    readonly tv: TestClient,
    readonly phones: ReadonlyMap<ElfId, TestClient>,
  ) {}

  /** Six players, named like their elves, in the first room; the Strongman is the host. */
  static async start(running: GameServer[], adventures: Adventures, level: Level): Promise<FamilyGame> {
    // Without the address, which could have the digits of a code.
    const server = await startTestServer(running, { walkMs: 100, lanAddress: null, adventures });
    const tv = await openTv(server);
    const phones = new Map<ElfId, TestClient>();
    for (const elf of ELF_IDS) phones.set(elf, await readyPlayer(server, elf, elf));
    const game = new FamilyGame(server, level, tv, phones);
    send(game.host, { t: 'chooseLevel', level });
    start(game.host);
    await game.everyPhone('pad');
    return game;
  }

  phoneOf(elf: ElfId): TestClient {
    const phone = this.phones.get(elf);
    if (!phone) throw new Error(`no phone of ${elf}`);
    return phone;
  }

  get host(): TestClient {
    return this.phoneOf('strongman');
  }

  async everyPhone(screen: string): Promise<void> {
    for (const phone of this.phones.values())
      await receive(phone, 'phoneView', (view) => view.screen === screen);
  }

  /** Everything that is sent from now on. */
  frames(): Frames {
    return {
      tv: rawFrames(this.tv),
      phones: ELF_IDS.map((elf) => [elf, rawFrames(this.phoneOf(elf))] as const),
    };
  }

  /** From the first room to its end. */
  async leavePackingRoom() {
    // The Keen Ear starts one step from the tile of both the safe and the door.
    const ear = this.phoneOf('keenEar');
    send(ear, { t: 'move', dir: 'ne' });
    send(ear, { t: 'action' });
    send(ear, { t: 'keypad', digits: codeIn(loadRoom('packing-room-v1', ROOMS_DIR, this.level)) });
    await receive(ear, 'phoneView', ({ closeUp }) => closeUp?.open === true);
    await pressAction(ear);
    const end = await this.roomDone();
    await this.everyPhone('done');
    return end;
  }

  /** The end of the room on the TV; fails after 1 second. */
  async roomDone() {
    const end = await receive(this.tv, 'tvView', ({ scene }) => scene === 'roomDone');
    if (end.scene !== 'roomDone') throw new Error('not the end');
    return end;
  }

  /** The next room, when its first picture is on the TV and on the phones. The map has been read. */
  async nextRoom() {
    const opened = await receive(this.tv, 'tvView', ({ scene }) => scene === 'room');
    await this.everyPhone('pad');
    return opened;
  }

  async replay(frames: Frames, play: RecordedPlay): Promise<void> {
    await replay(this.phones, frames.phones, this.tv, play);
  }

  /** The host starts the story again; everybody keeps the elf. */
  async playAgain() {
    send(this.host, { t: 'playAgain' });
    await this.everyPhone('chooseElf');
    for (const phone of this.phones.values()) ready(phone);
    await receive(this.host, 'phoneView', ({ canStart }) => canStart);
    start(this.host);
    return receive(this.tv, 'tvView');
  }
}
