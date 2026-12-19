import { expect, test, type Page, type ViewportSize } from '@playwright/test';
import { drawingSize, expectNoProblems, openTv, socketActivity } from './pages';

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const size = (width: number, height: number): ViewportSize => ({ width, height });

/** The table of the spec 012; `place` is the size of the canvas on the page. */
const WINDOWS = [
  { viewport: size(1280, 720), ratio: 1, drawing: size(1280, 720), place: size(1280, 720) },
  { viewport: size(1920, 1080), ratio: 1, drawing: size(1920, 1080), place: size(1920, 1080) },
  { viewport: size(1536, 864), ratio: 1.25, drawing: size(1920, 1080), place: size(1536, 864) },
  { viewport: size(1920, 1080), ratio: 2, drawing: size(3840, 2160), place: size(1920, 1080) },
  { viewport: size(3840, 2160), ratio: 1, drawing: size(3840, 2160), place: size(3840, 2160) },
  { viewport: size(1920, 1200), ratio: 1, drawing: size(1920, 1080), place: size(1920, 1080) },
  { viewport: size(2560, 1440), ratio: 2, drawing: size(3840, 2160), place: size(2560, 1440) },
  { viewport: size(1000, 1000), ratio: 1, drawing: size(1280, 720), place: size(1000, 562.5) },
];

async function expectDrawing(tv: Page, expected: ViewportSize): Promise<void> {
  const { width, height } = await drawingSize(tv);
  expect(Math.abs(width - expected.width), `width ${width}`).toBeLessThanOrEqual(1);
  expect(Math.abs(height - expected.height), `height ${height}`).toBeLessThanOrEqual(1);
}

for (const { viewport, ratio, drawing, place } of WINDOWS) {
  test(`tv drawing in a window of ${viewport.width}×${viewport.height} at ${ratio}`, async ({ browser }) => {
    const tv = await openTv(browser, { viewport, ratio });
    await expect(tv.locator('canvas')).toBeVisible();
    await expectDrawing(tv, drawing);

    const box = await tv.locator('canvas').boundingBox();
    if (!box) throw new Error('the canvas is not visible');
    expect(box.width).toBeCloseTo(place.width, 0);
    expect(box.height).toBeCloseTo(place.height, 0);
    // Phaser rounds the margins to whole pixels, so the two gaps may differ by a pixel or two.
    expect(Math.abs(viewport.width - box.width - 2 * box.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(viewport.height - box.height - 2 * box.y)).toBeLessThanOrEqual(2);
    expectNoProblems(tv);
  });
}

const ADDRESSES = [
  { query: '?picture=1080', drawing: size(1920, 1080) },
  { query: '?picture=720', drawing: size(1280, 720) },
  { query: '?picture=abc', drawing: size(3840, 2160) },
];

for (const { query, drawing } of ADDRESSES) {
  test(`tv drawing in 4K with ${query}`, async ({ browser }) => {
    const tv = await openTv(browser, { viewport: size(3840, 2160), query });
    await expect(tv.locator('canvas')).toBeVisible();
    await expectDrawing(tv, drawing);
    expectNoProblems(tv);
  });
}

test.describe('an open tv page follows', () => {
  const WITHIN_A_SECOND = { timeout: 1000 };

  test('the size of the window', async ({ browser }) => {
    const tv = await openTv(browser);
    for (const viewport of [size(1920, 1080), size(1280, 720)]) {
      await tv.setViewportSize(viewport);
      await expect.poll(() => drawingSize(tv), WITHIN_A_SECOND).toEqual(viewport);
    }
    await tv.setViewportSize(size(1, 1));
    await tv.waitForTimeout(600);
    expect(await drawingSize(tv)).toEqual(size(1280, 720));
    await tv.setViewportSize(size(1920, 1080));
    await expect.poll(() => drawingSize(tv), WITHIN_A_SECOND).toEqual(size(1920, 1080));
    expect(socketActivity(tv).opened).toBe(1);
    expectNoProblems(tv);
  });

  test('the zoom or another screen, when only the pixel ratio changes', async ({ browser }) => {
    const tv = await openTv(browser);
    const session = await tv.context().newCDPSession(tv);
    for (const ratio of [1.5, 1]) {
      await session.send('Emulation.setDeviceMetricsOverride', {
        ...size(1280, 720),
        deviceScaleFactor: ratio,
        mobile: false,
      });
      await expect.poll(() => drawingSize(tv), WITHIN_A_SECOND).toEqual(size(1280 * ratio, 720 * ratio));
    }
    expect(socketActivity(tv).opened).toBe(1);
    expectNoProblems(tv);
  });
});
