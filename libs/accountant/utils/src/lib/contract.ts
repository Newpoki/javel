import { personSchema, shareAccessSchema, shareMemberSchema } from '@javel/shared-utils/sharing';
import { z } from 'zod';

import { cardSkinSchema } from './card-skins.ts';

/**
 * Contract of the Accountant API, shared by the server and the web application. Every amount is a
 * whole number of cents, so that sums are exact; days are written `2026-12-19`.
 */

export const ACCOUNT_NAME_MAX_LENGTH = 50;
export const TRANSACTION_LABEL_MAX_LENGTH = 100;
export const TAG_NAME_MAX_LENGTH = 20;
export const TRANSACTION_TAGS_MAX = 20;
export const EXPORT_NAME_MAX_LENGTH = 100;
export const CARD_HOLDER_MAX_LENGTH = 50;
/** How many of the last digits of a card are kept, to tell it from the others. */
export const CARD_DIGITS = 3;
/** Digits accepted before and after the decimal separator of an amount, in euros. */
export const AMOUNT_DIGITS = { integer: 7, decimal: 2 } as const;
/** The highest amount these digits make, in cents. */
export const AMOUNT_MAX = 999_999_999;

const daySchema = z.iso.date();
const nameSchema = z.string().trim().min(1).max(ACCOUNT_NAME_MAX_LENGTH);
const initialBalanceSchema = z.number().int().min(-AMOUNT_MAX).max(AMOUNT_MAX);

/** Money going out of an account, or coming in. */
export const transactionKindSchema = z.enum(['EXPENSE', 'INCOME']);
export type TransactionKind = z.infer<typeof transactionKindSchema>;

/** Euros only, for now. */
export const currencySchema = z.enum(['EUR']);
export type Currency = z.infer<typeof currencySchema>;

export const accountBodySchema = z.object({
  name: nameSchema,
  /**
   * What the account holds when created: added as its opening transaction, an income or an
   * expense, which nobody changes. Nothing is added for 0.
   */
  initialBalance: initialBalanceSchema.default(0),
  /** The label of the opening transaction, in the language of the user. */
  openingLabel: z
    .string()
    .trim()
    .min(1)
    .max(TRANSACTION_LABEL_MAX_LENGTH)
    .default('Opening balance'),
  /** The day of the opening transaction, that of the device; that of the server otherwise. */
  today: daySchema.optional(),
});
export type AccountBody = z.input<typeof accountBodySchema>;
/** The same once validated. */
export type AccountInput = z.output<typeof accountBodySchema>;

/** Everything that can be changed in an account, sent as a whole: its balance never changes. */
export const updateAccountBodySchema = z.object({ name: nameSchema });
export type AccountUpdate = z.infer<typeof updateAccountBodySchema>;

/** Colours that each theme shows its own way. */
export const tagPresetSchema = z.enum([
  'RED',
  'ORANGE',
  'YELLOW',
  'GREEN',
  'TEAL',
  'BLUE',
  'PURPLE',
  'PINK',
]);
export type TagPreset = z.infer<typeof tagPresetSchema>;
export const TAG_PRESETS = tagPresetSchema.options;

/** A preset, or any colour as `#3b82f6`, the same in every theme. */
export const tagColorSchema = z.union([tagPresetSchema, z.string().regex(/^#[\da-f]{6}$/u)]);

/** Everything that makes a tag; no two tags of an account have the same name, whatever its case. */
export const tagBodySchema = z.object({
  name: z.string().trim().min(1).max(TAG_NAME_MAX_LENGTH),
  color: tagColorSchema,
});
export type TagBody = z.infer<typeof tagBodySchema>;

export const tagSchema = z.object({ id: z.string(), name: z.string(), color: tagColorSchema });
export type Tag = z.infer<typeof tagSchema>;

export const tagSummarySchema = tagSchema.extend({
  /** How many transactions have it; both sides of a transfer count as one. */
  transactionCount: z.number().int().nonnegative(),
});
export type TagSummary = z.infer<typeof tagSummarySchema>;
export const tagListSchema = z.array(tagSummarySchema);

/**
 * The tags to give to a transaction: existing ones by id, left out if they were deleted meanwhile,
 * and new ones, created with it.
 */
export const tagInputSchema = z.union([z.object({ id: z.string().min(1) }), tagBodySchema]);
export type TagInput = z.infer<typeof tagInputSchema>;
const tagInputsSchema = z.array(tagInputSchema).max(TRANSACTION_TAGS_MAX);

/** When the bank debited a transaction, or credited it; null as long as it did not. */
const debitedAtSchema = z.iso.datetime().nullable();

export const transactionBodySchema = z.object({
  kind: transactionKindSchema,
  label: z.string().trim().min(1).max(TRANSACTION_LABEL_MAX_LENGTH),
  /** Always positive: `kind` tells its direction. */
  amount: z.number().int().min(1).max(AMOUNT_MAX),
  /** In the future, the money has not moved yet. */
  date: daySchema,
  /** Left out, a new transaction is not debited, and one that changes keeps its own. */
  debitedAt: debitedAtSchema.optional(),
  tags: tagInputsSchema,
});
export type TransactionBody = z.infer<typeof transactionBodySchema>;

/** Money moved between two accounts of the user: an expense of one, an income of the other. */
export const transferBodySchema = z
  .object({
    sourceAccountId: z.string().min(1),
    destinationAccountId: z.string().min(1),
    amount: transactionBodySchema.shape.amount,
    date: daySchema,
    /** Labels of the expense and of the income, in the language of the user. */
    expenseLabel: transactionBodySchema.shape.label,
    incomeLabel: transactionBodySchema.shape.label,
    /** Of both sides; left out, now: transfers are immediate. */
    debitedAt: debitedAtSchema.optional(),
    tags: tagInputsSchema,
  })
  .refine(({ sourceAccountId, destinationAccountId }) => sourceAccountId !== destinationAccountId);
export type TransferBody = z.infer<typeof transferBodySchema>;

export const transactionSchema = z.object({
  id: z.string(),
  kind: transactionKindSchema,
  label: z.string(),
  amount: z.number().int().positive(),
  currency: currencySchema,
  date: daySchema,
  /**
   * The other account of an internal transfer: its side changes amount, date, tags and whether it is
   * debited, and is deleted, with this one. Null for any other transaction, and once that account is deleted.
   */
  transferAccount: z.object({ id: z.string(), name: z.string() }).nullable(),
  /** The recurrence that added it, both sides of a transfer alike; null for others. */
  recurrenceId: z.string().nullable(),
  /** By name. */
  tags: z.array(tagSchema),
  /**
   * Who added it, or created the recurrence that did; null once they deleted their Javel account.
   */
  createdBy: personSchema.nullable(),
  createdAt: z.iso.datetime(),
  /** What the account held when created: it is never changed nor deleted. */
  opening: z.boolean(),
  debitedAt: debitedAtSchema,
  /**
   * Set when a phone added it from a payment. The card is told to the person it belongs to only;
   * the others of a shared account know that it was a phone. It stays once the card is deleted.
   */
  cardPayment: z
    .object({ card: z.object({ skin: z.string(), lastDigits: z.string() }).nullable() })
    .nullable(),
});
export type Transaction = z.infer<typeof transactionSchema>;

/** The server cannot tell which day it is where the user is. */
export const accountsQuerySchema = z.object({ today: daySchema });

export const accountSummarySchema = shareAccessSchema.extend({
  id: z.string(),
  name: z.string(),
  /** Who created the account, the only one to delete it and share it. */
  holder: personSchema,
  /** What it holds at the end of the current month, what is still to come by then included. */
  balance: z.number().int(),
  /** Whether the phone of the user adds the payments of a card to it. */
  hasCards: z.boolean(),
});
export type AccountSummary = z.infer<typeof accountSummarySchema>;

export const accountListSchema = z.array(accountSummarySchema);

/** The accounts of the user, in the order they want to see them. */
export const accountOrderBodySchema = z.object({
  accountIds: z
    .array(z.string().min(1))
    .max(1000)
    .refine((ids) => new Set(ids).size === ids.length),
});
export type AccountOrderBody = z.infer<typeof accountOrderBodySchema>;

export const accountDetailSchema = shareAccessSchema.extend({
  id: z.string(),
  name: z.string(),
  holder: personSchema,
  /** The people it is shared with, besides its holder. */
  members: z.array(shareMemberSchema),
  /** Every transaction, those to come included, latest first. */
  transactions: z.array(transactionSchema),
  /** Whether the user already exported it to a Google Sheets document of their own. */
  hasExportDocument: z.boolean(),
});
export type AccountDetail = z.infer<typeof accountDetailSchema>;

export const accountParamsSchema = z.object({ accountId: z.string().min(1) });
export const transactionParamsSchema = accountParamsSchema.extend({
  transactionId: z.string().min(1),
});

export const accountShareParamsSchema = accountParamsSchema.extend({ shareId: z.string().min(1) });
export const tagParamsSchema = accountParamsSchema.extend({ tagId: z.string().min(1) });

/** A month, e.g. `2026-11`. */
export const monthSchema = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/u);

/** What a recurrence adds every month: an expense, an income or a transfer to another account. */
export const recurrenceKindSchema = z.enum(['EXPENSE', 'INCOME', 'TRANSFER']);
export type RecurrenceKind = z.infer<typeof recurrenceKindSchema>;

/** The day of the month; the last one of shorter months, past their end. */
const recurrenceDaySchema = z.number().int().min(1).max(31);

const recurrenceFields = {
  amount: transactionBodySchema.shape.amount,
  /** The first transaction is on that day, then every month on the same day. */
  firstDate: daySchema,
  /** Its last month; null to go on until it is stopped. */
  lastMonth: monthSchema.nullable(),
  /**
   * That of the first transaction only, the next ones being debited later; for a transfer, all of
   * them are debited unless null. Left out, as for a single transaction or transfer.
   */
  debitedAt: debitedAtSchema.optional(),
  tags: tagInputsSchema,
};

/** Whether a recurrence ends after it starts. */
const endsAfterStart = ({
  firstDate,
  lastMonth,
}: {
  firstDate: string;
  lastMonth: string | null;
}) => lastMonth === null || lastMonth >= firstDate.slice(0, 7);

/** A new recurrence of the account given in the path; the source of a transfer. */
export const recurrenceBodySchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.enum(['EXPENSE', 'INCOME']),
      label: transactionBodySchema.shape.label,
      ...recurrenceFields,
    }),
    z.object({
      kind: z.literal('TRANSFER'),
      destinationAccountId: z.string().min(1),
      /** Labels of the expense and of the income, in the language of the user. */
      expenseLabel: transactionBodySchema.shape.label,
      incomeLabel: transactionBodySchema.shape.label,
      ...recurrenceFields,
    }),
  ])
  .refine(endsAfterStart);
export type RecurrenceBody = z.infer<typeof recurrenceBodySchema>;

/**
 * Changes to a recurrence, sent as a whole. They apply to its transactions still to come, after
 * `today`, and to the months that follow; past transactions never change.
 */
export const recurrenceUpdateSchema = z.object({
  /** That of its expenses or incomes; for a transfer, that of its expenses. */
  label: transactionBodySchema.shape.label,
  /** That of the incomes of a transfer, kept when left out; ignored for others. */
  incomeLabel: transactionBodySchema.shape.label.optional(),
  amount: transactionBodySchema.shape.amount,
  day: recurrenceDaySchema,
  lastMonth: monthSchema.nullable(),
  tags: tagInputsSchema,
  today: daySchema,
});
export type RecurrenceUpdate = z.infer<typeof recurrenceUpdateSchema>;

const accountRefSchema = z.object({ id: z.string(), name: z.string() });

export const recurrenceSchema = z.object({
  id: z.string(),
  kind: recurrenceKindSchema,
  /** Where its money goes out, or comes in; the source of a transfer. */
  account: accountRefSchema,
  /** Where a transfer goes; null for others. */
  destination: accountRefSchema.nullable(),
  /** For a transfer, that of its expense. */
  label: z.string(),
  /** That of the income of a transfer; null for others. */
  incomeLabel: z.string().nullable(),
  amount: z.number().int().positive(),
  day: recurrenceDaySchema,
  firstMonth: monthSchema,
  lastMonth: monthSchema.nullable(),
  /** By name. */
  tags: z.array(tagSchema),
});
export type Recurrence = z.infer<typeof recurrenceSchema>;
export const recurrenceListSchema = z.array(recurrenceSchema);

export const recurrenceParamsSchema = z.object({ recurrenceId: z.string().min(1) });
/** Stopping a recurrence deletes its transactions after that day. */
export const stopRecurrenceQuerySchema = z.object({ today: daySchema });

/**
 * A payment card of the user, whose payments on their phone are added to an account. Its number and
 * its expiry date are never asked for: only its last digits are.
 */
export const cardBodySchema = z.object({
  skin: cardSkinSchema,
  /** The name written on it. */
  holderName: z.string().trim().min(1).max(CARD_HOLDER_MAX_LENGTH),
  /** Text, to keep the zeros they may start with. */
  lastDigits: z.string().regex(/^\d{3}$/u),
});
export type CardBody = z.infer<typeof cardBodySchema>;

export const cardSchema = z.object({
  id: z.string(),
  /** A skin that may no longer be offered. */
  skin: z.string(),
  holderName: z.string(),
  lastDigits: z.string(),
  /** When it last added an expense; null before the first one. */
  lastUsedAt: z.iso.datetime().nullable(),
});
export type Card = z.infer<typeof cardSchema>;
export const cardListSchema = z.array(cardSchema);

/** The token is told once, when the card is created: only its hash is kept. */
export const createdCardSchema = z.object({ card: cardSchema, token: z.string() });
export type CreatedCard = z.infer<typeof createdCardSchema>;

export const cardParamsSchema = accountParamsSchema.extend({ cardId: z.string().min(1) });

/**
 * A payment as an iOS automation tells it. Nothing is refused here: a field may be missing, empty
 * or written as the phone likes, and the answer has to be readable in a notification.
 */
export const cardPaymentBodySchema = z
  .object({
    amount: z.union([z.string(), z.number()]).catch(''),
    merchant: z.string().trim().catch(''),
  })
  .catch({ amount: '', merchant: '' });
export type CardPaymentBody = z.output<typeof cardPaymentBodySchema>;

/** What users grant for exports: access to the Google files that Javel created, and no other. */
export const GOOGLE_EXPORT_SCOPE = 'https://www.googleapis.com/auth/drive.file';

/** What to export of an account: the transactions of a period, maybe of a kind or with tags only. */
export const exportChoicesSchema = z.object({
  from: daySchema,
  to: daySchema,
  kind: z.enum(['ALL', ...transactionKindSchema.options]),
  /** Those with any of these tags; every transaction when empty. */
  tagIds: z.array(z.string()),
});
export type ExportChoices = z.infer<typeof exportChoicesSchema>;

const exportLineSchema = z.object({
  day: z.number().int().min(1).max(31),
  label: transactionBodySchema.shape.label,
  amount: transactionBodySchema.shape.amount,
});
export type ExportLine = z.infer<typeof exportLineSchema>;

/** What the sheet of a month shows. */
export const exportMonthSchema = z.object({
  month: monthSchema,
  /** Name of its sheet, in the language of the user. */
  title: z.string().min(1).max(50),
  /** What the account held at the end of the month before. */
  openingBalance: z.number().int(),
  /** Internal transfers received included. */
  incomes: z.array(exportLineSchema),
  /** Without the internal transfers sent. */
  expenses: z.array(exportLineSchema),
  /** Internal transfers sent to other accounts of the user. */
  transfers: z.array(exportLineSchema),
});
export type ExportMonth = z.infer<typeof exportMonthSchema>;

const exportLabelSchema = z.string().min(1).max(50);

/**
 * Months to write in the Google Sheets document of an account, exactly as the user previewed them:
 * the server does not work them out again.
 */
export const exportBodySchema = z.object({
  months: z
    .array(exportMonthSchema)
    .min(1)
    .max(240)
    .refine((months) => new Set(months.map(({ month }) => month)).size === months.length),
  locale: z.enum(['fr', 'en']),
  /** Which tables the sheets have: incomes, expenses with transfers sent, or all of them. */
  kind: exportChoicesSchema.shape.kind,
  /** Texts of the sheets, in that language. */
  labels: z.object({
    incomeTitle: exportLabelSchema,
    openingBalance: exportLabelSchema,
    incomeTotal: exportLabelSchema,
    expenseTitle: exportLabelSchema,
    expenseTotal: exportLabelSchema,
    transferTitle: exportLabelSchema,
    transferTotal: exportLabelSchema,
    grandTotal: exportLabelSchema,
  }),
  /** Months that the user agreed to replace in the document. */
  overwrite: z.array(monthSchema),
  /** Creates a document of that name, when the account has none. */
  newDocumentName: z.string().trim().min(1).max(EXPORT_NAME_MAX_LENGTH).optional(),
});
export type ExportBody = z.infer<typeof exportBodySchema>;

export const exportResultSchema = z.object({
  /** Where to open the document. */
  url: z.url(),
  added: z.array(monthSchema),
  replaced: z.array(monthSchema),
  /** Whether the document, read again, holds what was sent. */
  verified: z.boolean(),
  /** Whether the document is protected against changes. */
  locked: z.boolean(),
});
export type ExportResult = z.infer<typeof exportResultSchema>;

/** Why nothing was exported, when it depends on the user. */
export const exportRefusalSchema = z.discriminatedUnion('code', [
  z.object({ code: z.literal('GOOGLE_PERMISSION_REQUIRED') }),
  /** There is no document yet, or it was deleted: a new one needs a name. */
  z.object({ code: z.literal('DOCUMENT_MISSING') }),
  z.object({
    code: z.literal('MONTHS_ALREADY_EXPORTED'),
    /** Those the document already has, with how many transactions. */
    months: z.array(z.object({ month: monthSchema, count: z.number().int().nonnegative() })),
  }),
]);
export type ExportRefusal = z.infer<typeof exportRefusalSchema>;

/** Why an export failed, when it depends on Google: what it was doing and what Google said. */
export const exportFailureSchema = z.object({
  code: z.literal('EXPORT_FAILED'),
  /** Reading the document, creating it, unlocking it or writing into it. */
  step: z.enum(['read', 'create', 'unlock', 'write']).optional(),
  /** The message of Google, in the language of Google. */
  reason: z.string().max(500).optional(),
});
export type ExportFailure = z.infer<typeof exportFailureSchema>;

/** Error bodies carry a code only: the web application translates it. */
export const accountantErrorSchema = z.object({
  code: z.enum([
    'AUTH_REQUIRED',
    'INVALID_INPUT',
    'ACCOUNT_NOT_FOUND',
    'TRANSACTION_NOT_FOUND',
    'TAG_NOT_FOUND',
    'TAG_NAME_TAKEN',
    'RECURRENCE_NOT_FOUND',
    'CARD_NOT_FOUND',
    'EXPORT_FAILED',
    'OWN_EMAIL',
    'TOO_MANY_MEMBERS',
    'SHARE_NOT_FOUND',
    'INVALID_CURSOR',
  ]),
});
export type AccountantErrorCode = z.infer<typeof accountantErrorSchema>['code'];

/** Told live to the members of an account that changed, for them to load it again. */
export const accountantEventSchema = z.object({ accountId: z.string() });
export type AccountantEvent = z.infer<typeof accountantEventSchema>;
