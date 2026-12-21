import { expect, test, type Page } from '@playwright/test';
import { familyRooms } from '../../src/server/testServer';
import { middleOf } from './familyPair';
import { playOnOwnServer } from './ownServer';
import {
  actionsSent,
  countAllPixels,
  drawn,
  expectNoProblems,
  fingersOf,
  openTv,
  pressAction,
  startedPair,
  walk,
} from './pages';

// The Gingerbread Kitchen on Normal: a quick second tap does not take the icing off again, and the rows are on the floor.

playOnOwnServer(3114, familyRooms('gingerbread-kitchen'));

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

/** As in `trayShapes.ts`. */
const BAND = '#d9cbb8';

/** Two taps of one finger, as fast as the browser takes them. */
async function doubleTap(phone: Page): Promise<void> {
  const box = await phone.getByTestId('action-button').boundingBox();
  if (box === null) throw new Error('no action button');
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  const touch = await fingersOf(phone);
  // Sent together: waiting for each answer could take longer than a double tap.
  await Promise.all([
    touch('touchStart', [finger]),
    touch('touchEnd', []),
    touch('touchStart', [finger]),
    touch('touchEnd', []),
  ]);
}

test('a double tap puts the icing on once, and the rows of cookies are marked', async ({ browser }) => {
  const tv = await openTv(browser);
  const { ola, kuba } = await startedPair(browser, tv);
  const star = tv.locator('[data-testid="tv-object"][data-id="star3"]');

  await test.step('a band under every row, and bare floor between them', async () => {
    await expect(tv.locator('[data-testid="tv-object"][data-look="tray"]')).toHaveCount(4);
    await drawn(tv);
    const [onBand, between] = await countAllPixels(tv, [
      { part: middleOf({ x: 6, y: 2 }), color: BAND },
      { part: middleOf({ x: 6, y: 3 }), color: BAND },
    ]);
    expect(onBand).toBe(12 * 6);
    expect(between).toBe(0);
  });

  await test.step('two quick taps are sent, and the icing stays', async () => {
    await walk(kuba, 'se', 'se');
    await expect(tv.locator('[data-elf="tiny"]')).toHaveAttribute('data-tile', '5,6');
    await expect(star).toHaveAttribute('data-open', 'false');
    await doubleTap(kuba);
    await expect.poll(() => actionsSent(kuba)).toBe(2);
    await expect(star).toHaveAttribute('data-open', 'true');
    // Longer than the pause, so that a late second Action would be seen.
    await kuba.waitForTimeout(600);
    await expect(star).toHaveAttribute('data-open', 'true');
    await expect(kuba.getByTestId('toast')).toHaveText('Piernik ma lukier!');
  });

  await test.step('a press after a pause takes the icing off', async () => {
    await pressAction(kuba);
    await expect(star).toHaveAttribute('data-open', 'false');
    await expect(kuba.getByTestId('toast')).toHaveText('Lukier zlizany. Mniam!');
    expect(actionsSent(kuba)).toBe(3);
  });

  for (const page of [tv, ola, kuba]) expectNoProblems(page);
});
