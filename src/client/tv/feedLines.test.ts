import { describe, expect, it } from 'vitest';
import { BUCKET_LOOKS } from '../../shared/rooms/items';
import { REINDEER_SIGNS } from '../../shared/rooms/objects';
import { feedLines } from './feedLines';

/** Written by hand from spec 024, by the sign and then in the order of `BUCKET_LOOKS`. */
const SENTENCES = {
  pl: {
    star: [
      ...['Gwiazda zjadła siano', 'Gwiazda zjadła jabłka', 'Gwiazda zjadła marchewki'],
      ...['Gwiazda zjadła żołędzie', 'Gwiazda zjadła cukier', 'Gwiazda zjadła mech'],
      'Gwiazda zjadła pierniki',
    ],
    moon: [
      ...['Księżyc zjadł siano', 'Księżyc zjadł jabłka', 'Księżyc zjadł marchewki'],
      ...['Księżyc zjadł żołędzie', 'Księżyc zjadł cukier', 'Księżyc zjadł mech'],
      'Księżyc zjadł pierniki',
    ],
    bell: [
      ...['Dzwonek zjadł siano', 'Dzwonek zjadł jabłka', 'Dzwonek zjadł marchewki'],
      ...['Dzwonek zjadł żołędzie', 'Dzwonek zjadł cukier', 'Dzwonek zjadł mech'],
      'Dzwonek zjadł pierniki',
    ],
    nose: [
      ...['Rudolf zjadł siano', 'Rudolf zjadł jabłka', 'Rudolf zjadł marchewki'],
      ...['Rudolf zjadł żołędzie', 'Rudolf zjadł cukier', 'Rudolf zjadł mech'],
      'Rudolf zjadł pierniki',
    ],
  },
  en: {
    star: [
      ...['The Star ate hay', 'The Star ate apples', 'The Star ate carrots', 'The Star ate acorns'],
      ...['The Star ate sugar', 'The Star ate moss', 'The Star ate gingerbread'],
    ],
    moon: [
      ...['The Moon ate hay', 'The Moon ate apples', 'The Moon ate carrots', 'The Moon ate acorns'],
      ...['The Moon ate sugar', 'The Moon ate moss', 'The Moon ate gingerbread'],
    ],
    bell: [
      ...['The Bell ate hay', 'The Bell ate apples', 'The Bell ate carrots', 'The Bell ate acorns'],
      ...['The Bell ate sugar', 'The Bell ate moss', 'The Bell ate gingerbread'],
    ],
    nose: [
      ...['Rudolph ate hay', 'Rudolph ate apples', 'Rudolph ate carrots', 'Rudolph ate acorns'],
      ...['Rudolph ate sugar', 'Rudolph ate moss', 'Rudolph ate gingerbread'],
    ],
  },
} as const;

describe('feedLines', () => {
  it.each(
    (['pl', 'en'] as const).flatMap((language) => REINDEER_SIGNS.map((sign) => [language, sign] as const)),
  )('has a sentence for every feed: %s, %s', (language, sign) => {
    const feedings = BUCKET_LOOKS.map((look) => ({ sign, look, until: 1 }));
    expect(feedLines(feedings, language)).toEqual(
      SENTENCES[language][sign].map((label) => ({ label, value: '', isNumber: false })),
    );
  });

  it('keeps the order, and is empty without feedings', () => {
    const feedings = [
      { sign: 'bell', look: 'hayBucket', until: 2 },
      { sign: 'star', look: 'carrotBucket', until: 1 },
    ] as const;
    expect(feedLines(feedings, 'pl').map(({ label }) => label)).toEqual([
      'Dzwonek zjadł siano',
      'Gwiazda zjadła marchewki',
    ]);
    expect(feedLines([], 'pl')).toEqual([]);
  });
});
