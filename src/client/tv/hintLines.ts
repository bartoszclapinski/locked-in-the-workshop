export interface HintPart {
  text: string;
  bold: boolean;
  /** From the left edge of the line. */
  x: number;
}

/** Breaks a text into lines in which `boldWord` is bold; Phaser text has only one weight. */
export function hintLines(
  text: string,
  boldWord: string,
  maxWidth: number,
  measure: (text: string, bold: boolean) => number,
): HintPart[][] {
  const space = measure(' ', false);
  const lines: HintPart[][] = [];
  let line: HintPart[] = [];
  let lineWidth = 0;
  for (const word of text.split(' ').filter((part) => part !== '')) {
    const bold = word === boldWord;
    const width = measure(word, bold);
    if (line.length === 0 || lineWidth + space + width > maxWidth) {
      line = [{ text: word, bold, x: 0 }];
      lines.push(line);
      lineWidth = width;
      continue;
    }
    const last = line.at(-1);
    if (last?.bold === bold) last.text += ` ${word}`;
    else line.push({ text: word, bold, x: lineWidth + space });
    lineWidth += space + width;
  }
  return lines;
}
