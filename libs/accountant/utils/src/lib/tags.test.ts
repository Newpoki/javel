import { findTagByName, sortTags } from './tags.ts';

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
