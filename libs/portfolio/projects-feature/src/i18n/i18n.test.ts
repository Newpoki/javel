import { diffTranslationKeys } from '@javel/shared-i18n/testing';

import en from './en.json';
import fr from './fr.json';

describe('portfolioProjects translations', () => {
  it('defines the same keys in every locale', () => {
    expect(diffTranslationKeys(fr, en)).toEqual([]);
  });
});
