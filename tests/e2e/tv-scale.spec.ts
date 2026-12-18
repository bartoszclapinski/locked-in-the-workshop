import { expect, test } from '@playwright/test';

const cases = [
  { viewport: { width: 1280, height: 720 }, expected: { width: 1280, height: 720 } },
  { viewport: { width: 1920, height: 1080 }, expected: { width: 1920, height: 1080 } },
  { viewport: { width: 1000, height: 1000 }, expected: { width: 1000, height: 562.5 } },
];

for (const { viewport, expected } of cases) {
  test(`tv canvas fits ${viewport.width}×${viewport.height} at 16:9`, async ({ browser }) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto('/tv/');
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();
    await expect(page.getByTestId('tv-status')).toHaveText('Połączono z serwerem');

    const box = await canvas.boundingBox();
    expect(box?.width).toBeCloseTo(expected.width, 0);
    expect(box?.height).toBeCloseTo(expected.height, 0);
    const top = box?.y ?? 0;
    const bottomGap = viewport.height - top - (box?.height ?? 0);
    // Phaser rounds the margin to whole pixels, so the two gaps may differ by a pixel or two.
    expect(Math.abs(top - bottomGap)).toBeLessThanOrEqual(2);

    const internal = await canvas.evaluate((el: HTMLCanvasElement) => ({
      width: el.width,
      height: el.height,
    }));
    expect(internal).toEqual({ width: 1280, height: 720 });
    await context.close();
  });
}
