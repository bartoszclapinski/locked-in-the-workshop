import { describe, it } from 'vitest';
import { expectCompleteTranslations } from '../common/stringsTesting';
import { strings } from './strings';

describe('phone strings', () => {
  it('exist in Polish and English', () => {
    expectCompleteTranslations(strings);
  });
});
