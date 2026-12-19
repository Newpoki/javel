import { nameRoom, rename } from './names.ts';

const kitchen = { fr: 'Cuisine', en: 'Kitchen' };

describe('rename', () => {
  it('keeps the translations of a name left as it was', () => {
    expect(rename(kitchen, { name: 'Cuisine', locale: 'fr' })).toEqual(kitchen);
  });

  it('uses a new name in every language, be it the translation of the old one', () => {
    expect(rename(kitchen, { name: 'Kitchen', locale: 'fr' })).toEqual({
      fr: 'Kitchen',
      en: 'Kitchen',
    });
  });
});

describe('nameRoom', () => {
  it('never translates the name of a custom room', () => {
    const custom = { id: 'custom', name: { fr: 'Autre', en: 'Custom' }, isCustom: true };

    expect(nameRoom(custom, { name: 'Autre', locale: 'fr' })).toEqual({ fr: 'Autre', en: 'Autre' });
  });
});
