import { localDay } from '@javel/shared-utils/days';
import { personSchema } from '@javel/shared-utils/sharing';
import { z } from 'zod';

import {
  monthSchema,
  recurrenceKindSchema,
  tagColorSchema,
  transactionKindSchema,
} from './contract.ts';

/**
 * The history of an account: what its members did to it. Each entry keeps what it was about as it
 * was then, to stay readable once that is changed or deleted.
 */

export const ACTIVITY_PAGE_SIZE = 30;

/** A value before and after a change. */
const change = <T extends z.ZodType>(schema: T) => z.object({ from: schema, to: schema });

export const transactionSnapshotSchema = z.object({
  kind: transactionKindSchema,
  label: z.string(),
  amount: z.number().int(),
  date: z.iso.date(),
  /** The other account of a transfer, by name; null for any other transaction. */
  transferAccount: z.string().nullable(),
});
export type TransactionSnapshot = z.infer<typeof transactionSnapshotSchema>;

/** What changed in a transaction or a recurrence; tags by name. */
const tagChangesShape = {
  tagsAdded: z.array(z.string()),
  tagsRemoved: z.array(z.string()),
};

export const transactionChangesSchema = z.object({
  kind: change(transactionKindSchema).optional(),
  label: change(z.string()).optional(),
  amount: change(z.number().int()).optional(),
  date: change(z.iso.date()).optional(),
  debitedAt: change(z.iso.datetime().nullable()).optional(),
  ...tagChangesShape,
});
export type TransactionChanges = z.infer<typeof transactionChangesSchema>;

export const recurrenceSnapshotSchema = z.object({
  kind: recurrenceKindSchema,
  label: z.string(),
  amount: z.number().int(),
  day: z.number().int(),
});
export type RecurrenceSnapshot = z.infer<typeof recurrenceSnapshotSchema>;

export const recurrenceChangesSchema = z.object({
  label: change(z.string()).optional(),
  /** That of the incomes of a transfer. */
  incomeLabel: change(z.string().nullable()).optional(),
  amount: change(z.number().int()).optional(),
  day: change(z.number().int()).optional(),
  lastMonth: change(monthSchema.nullable()).optional(),
  ...tagChangesShape,
});
export type RecurrenceChanges = z.infer<typeof recurrenceChangesSchema>;

const tagSnapshotSchema = z.object({ name: z.string(), color: tagColorSchema });

/** Somebody invited, removed: their email is only told to the holder of the account. */
const memberSchema = z.object({
  email: z.string().nullable(),
  /** Null until somebody signs in with the email. */
  person: personSchema.nullable(),
});

/** What an entry of the history tells, by kind. */
export const activityChangeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ACCOUNT_CREATED'), name: z.string() }),
  z.object({
    kind: z.literal('ACCOUNT_CHANGED'),
    name: change(z.string()).optional(),
    initialBalance: change(z.number().int()).optional(),
  }),
  z.object({ kind: z.literal('ACCOUNT_EXPORTED'), months: z.array(monthSchema) }),
  z.object({ kind: z.literal('TRANSACTION_ADDED'), transaction: transactionSnapshotSchema }),
  z.object({
    kind: z.literal('TRANSACTION_CHANGED'),
    transaction: transactionSnapshotSchema,
    changes: transactionChangesSchema,
  }),
  z.object({ kind: z.literal('TRANSACTION_DELETED'), transaction: transactionSnapshotSchema }),
  z.object({ kind: z.literal('RECURRENCE_CREATED'), recurrence: recurrenceSnapshotSchema }),
  z.object({
    kind: z.literal('RECURRENCE_CHANGED'),
    recurrence: recurrenceSnapshotSchema,
    changes: recurrenceChangesSchema,
  }),
  z.object({ kind: z.literal('RECURRENCE_STOPPED'), recurrence: recurrenceSnapshotSchema }),
  z.object({ kind: z.literal('TAG_CREATED'), tag: tagSnapshotSchema }),
  z.object({
    kind: z.literal('TAG_CHANGED'),
    tag: tagSnapshotSchema,
    previous: tagSnapshotSchema,
  }),
  z.object({ kind: z.literal('TAG_DELETED'), tag: tagSnapshotSchema }),
  z.object({ kind: z.literal('MEMBER_INVITED'), member: memberSchema }),
  z.object({ kind: z.literal('MEMBER_REMOVED'), member: memberSchema }),
  z.object({ kind: z.literal('MEMBER_LEFT') }),
]);
export type ActivityChange = z.infer<typeof activityChangeSchema>;
export type ActivityKind = ActivityChange['kind'];

export const activityEntrySchema = z.object({
  id: z.string(),
  /** Who did it; null once they deleted their Javel account. */
  actor: personSchema.nullable(),
  createdAt: z.iso.datetime(),
  change: activityChangeSchema,
});
export type ActivityEntry = z.infer<typeof activityEntrySchema>;

export const activityQuerySchema = z.object({
  /** That of the previous page, given with it. */
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(ACTIVITY_PAGE_SIZE),
});

export const activityPageSchema = z.object({
  /** Latest first. */
  items: z.array(activityEntrySchema),
  /** Cursor of the next page; null on the last one. */
  nextCursor: z.string().nullable(),
});
export type ActivityPage = z.infer<typeof activityPageSchema>;

/** The tags added and removed between two lists of names. */
function tagChanges(from: readonly string[], to: readonly string[]) {
  return {
    tagsAdded: to.filter((name) => !from.includes(name)),
    tagsRemoved: from.filter((name) => !to.includes(name)),
  };
}

/** The values that differ between `from` and `to`, each with both of them. */
function changesOf<T extends object, K extends keyof T>(from: T, to: T, keys: readonly K[]) {
  return Object.fromEntries(
    keys
      .filter((key) => from[key] !== to[key])
      .map((key) => [key, { from: from[key], to: to[key] }]),
  );
}

export type TransactionState = Omit<TransactionSnapshot, 'transferAccount'> & {
  debitedAt: string | null;
  tags: string[];
};

/** What changed in a transaction; null when nothing did. */
export function transactionChanges(
  from: TransactionState,
  to: TransactionState,
): TransactionChanges | null {
  const changes = transactionChangesSchema.parse({
    ...changesOf(from, to, ['kind', 'label', 'amount', 'date', 'debitedAt']),
    ...tagChanges(from.tags, to.tags),
  });
  return hasChanges(changes) ? changes : null;
}

export type RecurrenceState = Pick<RecurrenceSnapshot, 'label' | 'amount' | 'day'> & {
  incomeLabel: string | null;
  lastMonth: string | null;
  tags: string[];
};

/** What changed in a recurrence; null when nothing did. */
export function recurrenceChanges(
  from: RecurrenceState,
  to: RecurrenceState,
): RecurrenceChanges | null {
  const changes = recurrenceChangesSchema.parse({
    ...changesOf(from, to, ['label', 'incomeLabel', 'amount', 'day', 'lastMonth']),
    ...tagChanges(from.tags, to.tags),
  });
  return hasChanges(changes) ? changes : null;
}

function hasChanges({ tagsAdded, tagsRemoved, ...values }: TransactionChanges | RecurrenceChanges) {
  return tagsAdded.length > 0 || tagsRemoved.length > 0 || Object.keys(values).length > 0;
}

/** What a person did in a day, latest first. */
export type ActivityPerson = {
  /** The id of the person; empty for those who deleted their Javel account. */
  key: string;
  person: ActivityEntry['actor'];
  entries: ActivityEntry[];
};

export type ActivityDay = {
  /** The day where the user is, e.g. `2026-12-19`. */
  day: string;
  people: ActivityPerson[];
};

/** Groups a history, latest first, by day, then by person. */
export function groupActivity(entries: readonly ActivityEntry[]): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const entry of entries) {
    const day = localDay(new Date(entry.createdAt));
    let group = days.at(-1);
    if (group?.day !== day) {
      group = { day, people: [] };
      days.push(group);
    }
    const key = entry.actor?.id ?? '';
    let person = group.people.find((other) => other.key === key);
    if (person === undefined) {
      person = { key, person: entry.actor, entries: [] };
      group.people.push(person);
    }
    person.entries.push(entry);
  }
  return days;
}
