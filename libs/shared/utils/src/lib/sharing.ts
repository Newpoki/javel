import { z } from 'zod';

/** Contract of what users share with each other, such as a grocery list or a house. */

/** People something can be shared with, its owner not counted. */
export const SHARE_MAX_MEMBERS = 20;

/** What the people sharing something see of each other. */
export const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});
export type Person = z.infer<typeof personSchema>;

/** The owner does anything with what they share; a guest only does some of it. */
export const shareRoleSchema = z.enum(['owner', 'guest']);
export type ShareRole = z.infer<typeof shareRoleSchema>;

/** Somebody something is shared with. */
export const shareMemberSchema = z.object({
  /** Identifies the share, not the person. */
  id: z.string(),
  /** Only told to the owner. */
  email: z.string().nullable(),
  /** Null until somebody signs in with the email, which only the owner knows about. */
  person: personSchema.nullable(),
});
export type ShareMember = z.infer<typeof shareMemberSchema>;

/** How the user reaches something. */
export const shareAccessSchema = z.object({
  role: shareRoleSchema,
  /** Whether it is shared with at least one person, signed up or not. */
  shared: z.boolean(),
});

/** How the user reaches something, and who else does. */
export const sharingSchema = shareAccessSchema.extend({
  owner: personSchema,
  members: z.array(shareMemberSchema),
});
export type Sharing = z.infer<typeof sharingSchema>;

/** An email as it identifies a user, whatever its case. */
export const shareEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** The emails of the people to share something with, besides those it already is shared with. */
export const shareBodySchema = z.object({
  emails: z.array(shareEmailSchema).min(1).max(SHARE_MAX_MEMBERS),
});
export type ShareBody = z.infer<typeof shareBodySchema>;

/** A signed-in user, as far as sharing needs to know. */
export type SharingUser = {
  id: string;
  /** In lower case; null when unverified, which gives access to nothing shared. */
  email: string | null;
};

/** Everyone who can access something. */
export type Audience = {
  ownerId: string;
  /** Emails it is shared with, signed up or not. */
  emails: string[];
};

/** Why something was not shared. */
export type ShareRefusal = 'OWN_EMAIL' | 'TOO_MANY_MEMBERS';

export function roleOf(user: SharingUser, ownerId: string): ShareRole {
  return user.id === ownerId ? 'owner' : 'guest';
}

export type SharingOptions = {
  /** Who looks at it. */
  user: SharingUser;
  ownerId: string;
  shares: readonly { id: string; email: string }[];
  /** The users, among others maybe, whose verified email it is shared with. */
  people: readonly (Person & { email: string })[];
};

/**
 * What a user is told about the people sharing something: everything for its owner; for a guest,
 * neither the emails nor those who have not signed in yet.
 */
export function presentSharing({
  user,
  ownerId,
  shares,
  people,
}: SharingOptions): Pick<Sharing, 'role' | 'shared' | 'members'> {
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
