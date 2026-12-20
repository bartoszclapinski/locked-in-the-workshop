// The font of every text on the TV, for drawing and for measuring, so that the two never disagree.
// The fonts themselves are in `common/fonts.css`.

export interface TextFont {
  readonly family: string;
  readonly weight: string;
}

const DEVICE = 'system-ui, sans-serif';
const OWN: Record<'bold' | 'normal', TextFont> = {
  bold: { family: `Fredoka, Rubik, ${DEVICE}`, weight: '600' },
  normal: { family: `Rubik, ${DEVICE}`, weight: '400' },
};
/** Without the names of the own fonts, so a font that comes too late does not change a single text. */
const OF_DEVICE: typeof OWN = {
  bold: { family: DEVICE, weight: '700' },
  normal: { family: DEVICE, weight: '400' },
};

let used = OWN;

export function textFont(bold: boolean): TextFont {
  return bold ? used.bold : used.normal;
}

/** The same for a canvas, e.g. `400 24px Rubik, system-ui, sans-serif`. */
export function canvasFont(size: number, bold: boolean): string {
  const { family, weight } = textFont(bold);
  return `${weight} ${size}px ${family}`;
}

/** From now on every text has the font of the device. */
export function useDeviceFont(): void {
  used = OF_DEVICE;
}

/** True when both fonts are there within the limit. With only one of them the layout would be a third one to check. */
export async function loadOwnFonts(fonts: Pick<FontFaceSet, 'load'>, limitMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), limitMs);
  });
  const both = Promise.all(['600 24px Fredoka', '400 24px Rubik'].map((font) => fonts.load(font))).then(
    // An empty list: the page has no such font.
    (lists) => lists.every((faces) => faces.length > 0),
    () => false,
  );
  const loaded = await Promise.race([both, tooLate]);
  clearTimeout(timer);
  return loaded;
}

/** Of the size: how far the Ż goes above the space Phaser counts, and the hook of the j to the left of its place. */
const STICKS_OUT = 0.13;

/** Space around a text, so that nothing is cut off. */
export function textPadding(content: string, size: number): { top: number; left: number } {
  const space = Math.ceil(STICKS_OUT * size);
  return { top: Math.max(4, space), left: content.startsWith('j') ? space : 0 };
}
