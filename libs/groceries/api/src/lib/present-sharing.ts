import type { GroceryListDetail, GroceryListRole, GroceryPerson } from '@javel/groceries-utils';

import type { GroceryUser } from './repository.ts';

export function roleOf(user: GroceryUser, ownerId: string): GroceryListRole {
  return user.id === ownerId ? 'owner' : 'guest';
}

export type SharingOptions = {
  /** Who looks at the list. */
  user: GroceryUser;
  ownerId: string;
  shares: readonly { id: string; email: string }[];
  /** The users, among others maybe, whose verified email the list is shared with. */
  people: readonly (GroceryPerson & { email: string })[];
};

/**
 * What a user is told about the people sharing a list: everything for its owner; for a guest,
 * neither the emails nor those who have not signed in yet.
 */
export function presentSharing({
  user,
  ownerId,
  shares,
  people,
}: SharingOptions): Pick<GroceryListDetail, 'role' | 'shared' | 'members'> {
  const role = roleOf(user, ownerId);
  const members = shares.map(({ id, email }) => {
    const found = people.find((person) => person.email.toLowerCase() === email);
    return {
      id,
      email: role === 'owner' ? email : null,
      person: found === undefined ? null : { id: found.id, name: found.name, image: found.image },
    };
  });
  return {
    role,
    shared: shares.length > 0,
    members: role === 'owner' ? members : members.filter(({ person }) => person !== null),
  };
}
