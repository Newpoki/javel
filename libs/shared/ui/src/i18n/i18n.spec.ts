import { diffTranslationKeys } from '@javel/shared-i18n/testing';
import { describe, expect, it } from 'vitest';

import en from './en.json';
import fr from './fr.json';

describe('common translations', () => {
  it('defines the same keys in every locale', () => {
    expect(diffTranslationKeys(fr, en)).toEqual([]);
  });
});
