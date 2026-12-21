import { expect, type Page } from '@playwright/test';
import { DOUBLE_TAP_MS } from '../../src/shared/game/items';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { PlayedStep, RecordedPlay } from '../../src/shared/game/testPlay';
import type { ElfId } from '../../src/shared/lobby/elves';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import { NO_HURRY, takesTaps, tapKeys, walk } from './pages';

/** Does on the real phones what the players of this game did, and compares what they see. */
export async function replay(
  play: Pick<RecordedPlay, 'room' | 'lobby' | 'steps'>,
  tv: Page,
  phones: ReadonlyMap<ElfId, Page>,
): Promise<void> {
  const usedAt = new Map<ElfId, number>();
  /** The TV shows where this elf should be, so the other phone can go on. */
  const arrived = (elf: ElfId, { game }: PlayedStep): Promise<void> => {
    const tile = game.tiles[elf];
    return expect(tv.locator(`[data-testid="tv-player"][data-elf="${elf}"]`)).toHaveAttribute(
      'data-tile',
      tile ? nameOf(tile) : '',
    );
  };
  for (const [i, step] of play.steps.entries()) {
    if (step.by === null) {
      const done = play.room.plates.filter(({ flag }) => step.game.flags.includes(flag));
      await expect(tv.locator('[data-testid="tv-plate"][data-state="done"]')).toHaveCount(
        done.flatMap(({ tiles }) => tiles).length,
      );
      continue;
    }
    const { elf, action } = step.by;
    const phone = phones.get(elf);
    if (!phone) throw new Error(`no phone of ${elf}`);
    const view = viewForPhone(step.game, play.lobby, elf, play.room);
    switch (action.t) {
      case 'move': {
        await walk(phone, action.dir);
        const next = play.steps[i + 1]?.by;
        if (next?.elf !== elf || next.action.t !== 'move') await arrived(elf, step);
        break;
      }
      case 'inspect':
        await phone.getByTestId('magnifier-button').tap();
        await expect(phone.getByTestId('close-up-title')).toHaveText(view.closeUp?.title.pl ?? '');
        if (view.closeUp?.digit) {
          await expect(phone.getByTestId('close-up-digit')).toHaveText(String(view.closeUp.digit.value));
        } else await expect(phone.getByTestId('close-up-digit')).toBeHidden();
        break;
      case 'closePanel':
        await phone.getByTestId('close-button').tap();
        await expect(phone.getByTestId('close-up')).toBeHidden();
        break;
      case 'action': {
        const passed = performance.now() - (usedAt.get(elf) ?? -Infinity);
        if (passed < DOUBLE_TAP_MS + 50) await phone.waitForTimeout(DOUBLE_TAP_MS + 50 - passed);
        await phone.getByTestId('action-button').tap();
        usedAt.set(elf, performance.now());
        if (step.game.completed !== null) break;
        if (view.closeUp?.keypad) await takesTaps(phone, 'keypad', NO_HURRY);
        else if (view.carrying) {
          await expect(phone.getByTestId('item-name')).toHaveText(view.carrying.name.pl);
          await expect(phone.getByTestId('item-label')).toHaveText(view.carrying.label?.pl ?? '');
        } else await expect(phone.getByTestId('item-label')).toBeHidden();
        // Before another phone uses something that depends on it.
        // Which are open, not how many: one can close when another one opens. And which sign each of them has.
        await expect
          .poll(() =>
            tv
              .getByTestId('tv-object')
              .evaluateAll((objects) =>
                objects.map((object) =>
                  ['data-id', 'data-open', 'data-sign'].map((name) => object.getAttribute(name)),
                ),
              ),
          )
          .toEqual(
            roomNow(play.room, step.game).objects.map(({ id, isOpen, sign }) => [
              id,
              String(isOpen),
              sign ?? null,
            ]),
          );
        break;
      }
      case 'keypad':
        await tapKeys(phone, ...action.digits, 'ok');
        await takesTaps(phone, 'pad', NO_HURRY);
        break;
    }
  }
}
