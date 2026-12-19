import { expect, test, type Page, type ViewportSize } from '@playwright/test';
import { WITHIN_A_SECOND, drawingSize, expectNoProblems, openTv, socketActivity } from './pages';

test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

const size = (width: number, height: number): ViewportSize => ({ width, height });

/** The table of the spec 013: `drawing` with `/tv/`, `in4K` with `?picture=2160`; `place` is the size of the canvas on the page. */
const WINDOWS = [
  { viewport: size(1280, 720), ratio: 1, drawing: size(1280, 720), in4K: size(1280, 720) },
  { viewport: size(1920, 1080), ratio: 1, drawing: size(1920, 1080), in4K: size(1920, 1080) },
  { viewport: size(1536, 864), ratio: 1.25, drawing: size(1920, 1080), in4K: size(1920, 1080) },
  { viewport: size(1920, 1080), ratio: 2, drawing: size(1920, 1080), in4K: size(3840, 2160) },
  { viewport: size(2560, 1440), ratio: 1, drawing: size(1920, 1080), in4K: size(2560, 1440) },
  { viewport: size(3840, 2160), ratio: 1, drawing: size(1920, 1080), in4K: size(3840, 2160) },
  { viewport: size(2560, 1440), ratio: 2, drawing: size(1920, 1080), in4K: size(3840, 2160) },
  {
    viewport: size(1920, 1200),
    ratio: 1,
    drawing: size(1920, 1080),
    in4K: size(1920, 1080),
    place: size(1920, 1080),
  },
  {
    viewport: size(1000, 1000),
    ratio: 1,
    drawing: size(1280, 720),
    in4K: size(1280, 720),
    place: size(1000, 562.5),
  },
];
const CASES = WINDOWS.flatMap(({ drawing, in4K, place, ...window }) => [
  { ...window, place: place ?? window.viewport, query: '', drawing },
  { ...window, place: place ?? window.viewport, query: '?picture=2160', drawing: in4K },
]);

async function expectDrawing(tv: Page, expected: ViewportSize): Promise<void> {
  const { width, height } = await drawingSize(tv);
  expect(Math.abs(width - expected.width), `width ${width}`).toBeLessThanOrEqual(1);
  expect(Math.abs(height - expected.height), `height ${height}`).toBeLessThanOrEqual(1);
}

for (const { viewport, ratio, query, drawing, place } of CASES) {
  test(`/tv/${query} in a window of ${viewport.width}×${viewport.height} at ${ratio}`, async ({
    browser,
  }) => {
    const tv = await openTv(browser, { viewport, ratio, query });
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
  { query: '?picture=abc', drawing: size(1920, 1080) },
  { query: '?picture=4k', drawing: size(1920, 1080) },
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

  test('a window that grows to 4K, with the same light drawing', async ({ browser }) => {
    const fullHd = size(1920, 1080);
    const tv = await openTv(browser, { viewport: fullHd });
    await expect.poll(() => drawingSize(tv), WITHIN_A_SECOND).toEqual(fullHd);
    for (const viewport of [size(3840, 2160), fullHd]) {
      await tv.setViewportSize(viewport);
      await expect
        .poll(() => tv.locator('canvas').boundingBox(), WITHIN_A_SECOND)
        .toEqual({ x: 0, y: 0, ...viewport });
      // Longer than the page needs to follow the window.
      await tv.waitForTimeout(600);
      expect(await drawingSize(tv)).toEqual(fullHd);
    }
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
