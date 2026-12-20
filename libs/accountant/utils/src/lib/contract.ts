import { personSchema } from '@javel/shared-utils/sharing';
import { z } from 'zod';

/**
 * Contract of the Accountant API, shared by the server and the web application. Every amount is a
 * whole number of cents, so that sums are exact; days are written `2026-12-19`.
 */

export const ACCOUNT_NAME_MAX_LENGTH = 50;
export const TRANSACTION_LABEL_MAX_LENGTH = 100;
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
  /** What the account held before any of its transactions. */
  initialBalance: initialBalanceSchema.default(0),
});
export type AccountBody = z.input<typeof accountBodySchema>;
/** The same once validated. */
export type AccountInput = z.output<typeof accountBodySchema>;

/** Everything that can be changed in an account, sent as a whole. */
export const updateAccountBodySchema = z.object({
  name: nameSchema,
  initialBalance: initialBalanceSchema,
});

export const transactionBodySchema = z.object({
  kind: transactionKindSchema,
  label: z.string().trim().min(1).max(TRANSACTION_LABEL_MAX_LENGTH),
  /** Always positive: `kind` tells its direction. */
  amount: z.number().int().min(1).max(AMOUNT_MAX),
  /** In the future, the money has not moved yet. */
  date: daySchema,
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
   * The other account of an internal transfer: its side changes amount and date, and is deleted,
   * with this one. Null for any other transaction, and once that account is deleted.
   */
  transferAccount: z.object({ id: z.string(), name: z.string() }).nullable(),
});
export type Transaction = z.infer<typeof transactionSchema>;

/** The server cannot tell which day it is where the user is. */
export const accountsQuerySchema = z.object({ today: daySchema });

export const accountSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Who created the account. */
  holder: personSchema,
  /** What it holds today, without what is still to come. */
  balance: z.number().int(),
});
export type AccountSummary = z.infer<typeof accountSummarySchema>;

export const accountListSchema = z.array(accountSummarySchema);

export const accountDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  holder: personSchema,
  initialBalance: z.number().int(),
  /** Every transaction, those to come included, latest first. */
  transactions: z.array(transactionSchema),
});
export type AccountDetail = z.infer<typeof accountDetailSchema>;

export const accountParamsSchema = z.object({ accountId: z.string().min(1) });
export const transactionParamsSchema = accountParamsSchema.extend({
  transactionId: z.string().min(1),
});

/** Error bodies carry a code only: the web application translates it. */
export const accountantErrorSchema = z.object({
  code: z.enum(['AUTH_REQUIRED', 'INVALID_INPUT', 'ACCOUNT_NOT_FOUND', 'TRANSACTION_NOT_FOUND']),
});
export type AccountantErrorCode = z.infer<typeof accountantErrorSchema>['code'];
