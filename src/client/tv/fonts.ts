// The font of every text on the TV, for drawing and for measuring, so that the two never disagree.

export interface TextFont {
  readonly family: string;
  readonly weight: string;
}

const DEVICE = 'system-ui, sans-serif';

export function textFont(bold: boolean): TextFont {
  return { family: DEVICE, weight: bold ? '700' : '400' };
}

/** The same for a canvas, e.g. `400 24px system-ui, sans-serif`. */
export function canvasFont(size: number, bold: boolean): string {
  const { family, weight } = textFont(bold);
  return `${weight} ${size}px ${family}`;
}
