import { presentSharing, shareEmailSchema } from './sharing.ts';

const grace = { id: 'grace', name: 'Grace Hopper', image: null };
const sharing = {
  ownerId: 'ada',
  shares: [
    { id: 'share-1', email: 'grace@example.com' },
    { id: 'share-2', email: 'new@example.com' },
  ],
  people: [{ ...grace, email: 'Grace@example.com' }],
};

describe('sharing', () => {
  it('identifies people by their email, whatever its case', () => {
    expect(shareEmailSchema.parse(' Grace@Example.com ')).toBe('grace@example.com');
  });

  it('tells the owner everything, and guests only who signed in', () => {
    expect(presentSharing({ ...sharing, user: { id: 'ada', email: 'ada@example.com' } })).toEqual({
      role: 'owner',
      shared: true,
      members: [
        { id: 'share-1', email: 'grace@example.com', person: grace },
        { id: 'share-2', email: 'new@example.com', person: null },
      ],
    });
    expect(
      presentSharing({ ...sharing, user: { id: 'grace', email: 'grace@example.com' } }),
    ).toEqual({
      role: 'guest',
      shared: true,
      members: [{ id: 'share-1', email: null, person: grace }],
    });
  });
});
