import { findTagByName, isLightColor, isTagPreset, sortTags } from './tags.ts';

const tags = [{ name: 'Voiture' }, { name: 'épicerie' }, { name: 'Loisirs' }];

describe('findTagByName', () => {
  it('finds a tag whatever its case, but not from a part of its name', () => {
    expect(findTagByName(tags, ' voiture ')).toBe(tags[0]);
    expect(findTagByName(tags, 'Voitu')).toBeUndefined();
    expect(findTagByName(tags, 'epicerie')).toBeUndefined();
  });
});

describe('sortTags', () => {
  it('lists tags by name, accents aside', () => {
    expect(sortTags(tags).map(({ name }) => name)).toEqual(['épicerie', 'Loisirs', 'Voiture']);
  });
});

describe('the colour of a tag', () => {
  it('is a preset or a code', () => {
    expect(isTagPreset('TEAL')).toBe(true);
    expect(isTagPreset('#3b82f6')).toBe(false);
  });

  it('tells whether its text must be dark', () => {
    expect(['#ffffff', '#ffe600', '#00ff00'].map(isLightColor)).toEqual([true, true, true]);
    expect(['#000000', '#1e3a8a', '#b00020'].map(isLightColor)).toEqual([false, false, false]);
  });
});
