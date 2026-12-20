import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const CLIENT = path.resolve(import.meta.dirname, '../../src/client');
const read = (file: string): string => readFileSync(path.join(CLIENT, file), 'utf8');

interface Rule {
  readonly selector: string;
  /** In their order, e.g. `['font', 'inherit']`. */
  readonly declarations: readonly (readonly [property: string, value: string])[];
}

/** The innermost blocks, also those inside `@media`. */
function rulesOf(css: string): Rule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...withoutComments.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({
    selector: selector.trim(),
    declarations: body
      .split(';')
      .filter((one) => one.trim() !== '')
      .map((one) => {
        const colon = one.indexOf(':');
        return [one.slice(0, colon).trim(), one.slice(colon + 1).trim()] as const;
      }),
  }));
}

const valueOf = ({ declarations }: Rule, property: string): string | undefined =>
  declarations.findLast(([name]) => name === property)?.[1];
const placeOf = ({ declarations }: Rule, property: string): number =>
  declarations.findLastIndex(([name]) => name === property);

describe('the fonts of the phone', () => {
  const rules = rulesOf(read('phone/styles.css'));
  const ruleOf = (selector: string): Rule => {
    const rule = rules.find((one) => one.selector === selector);
    if (!rule) throw new Error(`no rule for ${selector}`);
    return rule;
  };

  it('are Rubik for the page and Fredoka for what stands out', () => {
    expect(valueOf(ruleOf(':root'), '--text')).toBe('Rubik, system-ui, sans-serif');
    expect(valueOf(ruleOf(':root'), '--heading')).toBe('Fredoka, Rubik, system-ui, sans-serif');
    expect(valueOf(ruleOf('html,\nbody'), 'font-family')).toBe('var(--text)');
  });

  it('are Fredoka in headings, which are bold without a rule', () => {
    expect(valueOf(ruleOf('h1'), 'font-family')).toBe('var(--heading)');
    expect(valueOf(ruleOf('h1'), 'font-weight')).toBe('600');
  });

  it('are Fredoka exactly in the rules with a weight', () => {
    const bold = rules.filter((rule) => valueOf(rule, 'font-weight') !== undefined);
    expect(bold.length).toBeGreaterThan(10);
    for (const rule of bold) {
      expect(valueOf(rule, 'font-family'), rule.selector).toBe('var(--heading)');
      expect(valueOf(rule, 'font-weight'), rule.selector).toBe(rule.selector === '.digit' ? '700' : '600');
      // `font: inherit` sets the family and the weight, too.
      const inherited = placeOf(rule, 'font');
      expect(placeOf(rule, 'font-family'), rule.selector).toBeGreaterThan(inherited);
      expect(placeOf(rule, 'font-weight'), rule.selector).toBeGreaterThan(inherited);
    }
    const inHeadings = rules.filter((rule) => valueOf(rule, 'font-family') === 'var(--heading)');
    expect(inHeadings).toEqual(bold);
  });
});

describe('the loading of the fonts', () => {
  it('shows no text in another font first', () => {
    const faces = rulesOf(read('common/fonts.css')).filter(({ selector }) => selector === '@font-face');
    expect(faces.map((face) => valueOf(face, 'font-family'))).toEqual(['Fredoka', 'Rubik']);
    for (const face of faces) expect(valueOf(face, 'font-display')).toBe('block');
  });

  // It looks like an easy win, but with a preload Chromium shows no text at all until the font comes, also after the
  // 3 seconds of `font-display: block`. Without it a phone with a late font can be read after 3 seconds.
  it.each(['tv/index.html', 'phone/index.html'])('has no preload: %s', (page) => {
    expect(read(page)).toContain('<link rel="stylesheet" href="../common/fonts.css" />');
    expect(read(page)).not.toMatch(/preload/i);
  });
});
