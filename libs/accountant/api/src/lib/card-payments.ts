import { createHash, randomBytes } from 'node:crypto';

import {
  AMOUNT_MAX,
  formatCents,
  parsePaymentAmount,
  toCents,
  TRANSACTION_LABEL_MAX_LENGTH,
  type CardPaymentBody,
} from '@javel/accountant-utils';

/**
 * Within that time, in milliseconds, the same payment again may be a new try after a refusal: iOS
 * does not tell the payments that the bank refused.
 */
export const REPEATED_PAYMENT_DELAY = 5 * 60 * 1000;

/** A new token for the phone to add the payments of a card, impossible to guess. */
export function createCardToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What is kept of a token: enough to recognize it, not to use it. */
export function hashCardToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** The token of an `Authorization: Bearer …` header. */
export function bearerToken(authorization: string | undefined): string | null {
  return /^Bearer\s+(\S+)\s*$/iu.exec(authorization ?? '')?.[1] ?? null;
}

const paris = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day it is in France, where the accounts are held, e.g. `2026-12-19`: iOS gives no date. */
export function parisDay(moment: Date): string {
  return paris.format(moment);
}

/** The cents and the merchant of a payment; no amount when nothing can be made of it. */
export function readCardPayment({ amount, merchant }: CardPaymentBody): {
  amount: number | null;
  merchant: string;
} {
  return {
    amount: typeof amount === 'number' ? validCents(toCents(amount)) : parsePaymentAmount(amount),
    merchant: merchant
      .slice(0, TRANSACTION_LABEL_MAX_LENGTH)
      // Half an emoji, when cut in the middle of it.
      .replace(/[\uD800-\uDBFF]$/u, '')
      .trim(),
  };
}

const validCents = (cents: number) => (cents >= 1 && cents <= AMOUNT_MAX ? cents : null);

type Locale = 'fr' | 'en';

/** The language of the phone, from its `Accept-Language` header. */
export function localeOf(acceptLanguage: string | undefined): Locale {
  return /^\s*en\b/iu.test(acceptLanguage ?? '') ? 'en' : 'fr';
}

type PaymentMessages = {
  /** The expense of a payment whose merchant is unknown. */
  label: (lastDigits: string) => string;
  added: (amount: number, merchant: string, account: string) => string;
  repeated: (amount: number, merchant: string, account: string) => string;
  noAmount: (merchant: string, account: string) => string;
  unknownCard: string;
};

/**
 * What the phone shows after a payment. Unlike the errors of the other routes, no application is
 * there to translate them.
 */
export const paymentMessages: Record<Locale, PaymentMessages> = {
  fr: {
    label: (lastDigits) => `Paiement carte X${lastDigits}`,
    added: (amount, merchant, account) =>
      `${formatCents(amount, 'fr')}${merchant && ` chez ${merchant}`} ajoutés à ${account}.`,
    repeated: (amount, merchant, account) =>
      `Doublon possible : ${formatCents(amount, 'fr')}${merchant && ` chez ${merchant}`} ajoutés une 2e fois à ${account}. Si le premier paiement a été refusé, supprimez une des deux dépenses.`,
    noAmount: (merchant, account) =>
      `Paiement${merchant && ` chez ${merchant}`} reçu sans montant en euros : ajoutez la dépense à la main dans ${account}.`,
    unknownCard:
      'Cette carte n’est plus liée à Accountant : la dépense n’a pas été ajoutée. Vérifiez le jeton de l’automatisation.',
  },
  en: {
    label: (lastDigits) => `Card payment X${lastDigits}`,
    added: (amount, merchant, account) =>
      `${formatCents(amount, 'en')}${merchant && ` at ${merchant}`} added to ${account}.`,
    repeated: (amount, merchant, account) =>
      `Possible duplicate: ${formatCents(amount, 'en')}${merchant && ` at ${merchant}`} added to ${account} a second time. If the first payment was declined, delete one of the two expenses.`,
    noAmount: (merchant, account) =>
      `Payment${merchant && ` at ${merchant}`} received without an amount in euros: add the expense to ${account} yourself.`,
    unknownCard:
      'This card is no longer linked to Accountant: the expense was not added. Check the token of the automation.',
  },
};
