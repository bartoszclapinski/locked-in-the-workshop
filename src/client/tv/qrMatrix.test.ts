import { create } from 'qrcode';
import { describe, expect, it } from 'vitest';
import { qrMatrix, type QrMatrix } from './qrMatrix';

const JOIN_URL = 'http://192.168.100.200:5173/phone/?room=MROZ';

/** The 7×7 corner square a phone camera looks for: dark ring, light ring, dark 3×3 centre. */
function hasFinderAt(qr: QrMatrix, top: number, left: number): boolean {
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const ring = Math.max(Math.abs(row - 3), Math.abs(col - 3));
      if (qr.isDark(top + row, left + col) !== (ring !== 2)) return false;
    }
  }
  return true;
}

describe('qrMatrix', () => {
  it('encodes exactly the join address', () => {
    const { segments } = create(JOIN_URL, { errorCorrectionLevel: 'M' });
    const text = segments
      .map(({ data }) => (typeof data === 'string' ? data : new TextDecoder().decode(data as Uint8Array)))
      .join('');
    expect(text).toBe(JOIN_URL);
  });

  it('has the same modules as the encoded address', () => {
    const { modules } = create(JOIN_URL, { errorCorrectionLevel: 'M' });
    const qr = qrMatrix(JOIN_URL);
    for (let row = 0; row < qr.size; row++) {
      for (let col = 0; col < qr.size; col++) {
        expect(qr.isDark(row, col)).toBe(Boolean(modules.get(row, col)));
      }
    }
  });

  it('fits the longest home address in 29 modules', () => {
    expect(qrMatrix(JOIN_URL).size).toBe(29);
  });

  it('is not mirrored or rotated', () => {
    const qr = qrMatrix(JOIN_URL);
    const far = qr.size - 7;
    expect(hasFinderAt(qr, 0, 0)).toBe(true);
    expect(hasFinderAt(qr, 0, far)).toBe(true);
    expect(hasFinderAt(qr, far, 0)).toBe(true);
    expect(hasFinderAt(qr, far, far)).toBe(false);
    // The QR standard always has a dark module here; its mirror image is (8, size - 8).
    expect(qr.isDark(qr.size - 8, 8)).toBe(true);
  });
});
