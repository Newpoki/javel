import { formatCents, signedAmount, type Tag, type Transaction } from '@javel/accountant-utils';
import { UserAvatar } from '@javel/auth-feature';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { cn } from '@javel/shared-utils';
import { CircleCheckIcon, LockIcon, RepeatIcon } from 'lucide-react';

import { CardPaymentOrigin } from './card-payment-origin.tsx';
import { TagChip } from './tag-chip.tsx';
import { useAuthor } from './transaction-author.tsx';
import { TransactionIcon } from './transaction-icon.tsx';

export type TransactionSummaryProps = {
  transaction: Pick<Transaction, 'kind' | 'label' | 'amount'> & {
    tags: readonly Pick<Tag, 'name' | 'color'>[];
    /** Whether a recurrence added it. */
    recurrenceId?: string | null;
    /** Whether it is what the account held when created, which never changes. */
    opening?: boolean;
    /** The payment that a phone added it from. */
    cardPayment?: Transaction['cardPayment'];
  };
  /** Whether the bank debited it, or credited it. */
  debited?: boolean;
  /** Who added it, shown in the accounts shared with others only. */
  author?: Transaction['createdBy'] | undefined;
};

/** A transaction on a line: its label, its tags, what it moves and maybe who added it. */
export function TransactionSummary({
  transaction: {
    kind,
    label,
    amount,
    tags,
    recurrenceId = null,
    opening = false,
    cardPayment = null,
  },
  debited = false,
  author,
}: TransactionSummaryProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();

  return (
    <span className="flex min-h-14 items-center gap-3 px-4 py-2">
      <TransactionIcon kind={kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium break-words">
          {label}
          {debited && (
            <>
              <CircleCheckIcon
                className="ml-1.5 inline size-3.5 align-[-2px] text-green-700 dark:text-green-400"
                aria-hidden
              />
              <span className="sr-only">{` (${t(`debited.${kind}.done`)})`}</span>
            </>
          )}
          {recurrenceId !== null && (
            <>
              <RepeatIcon
                className="ml-1.5 inline size-3.5 align-[-2px] text-muted-foreground"
                aria-hidden
              />
              <span className="sr-only">{` (${t('transactions.recurring')})`}</span>
            </>
          )}
          {opening && (
            <>
              <LockIcon
                className="ml-1.5 inline size-3.5 align-[-2px] text-muted-foreground"
                aria-hidden
              />
              <span className="sr-only">{` (${t('transactions.opening')})`}</span>
            </>
          )}
        </span>
        {cardPayment !== null && <CardPaymentOrigin cardPayment={cardPayment} />}
        {tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <TagChip key={tag.name} tag={tag} />
            ))}
          </span>
        )}
      </span>
      {/* Only expenses have a sign; the icon tells them apart without the colours. */}
      <span
        className={cn(
          'shrink-0 text-sm font-medium tabular-nums',
          kind === 'INCOME' ? 'text-green-700 dark:text-green-400' : 'text-destructive',
        )}
      >
        {formatCents(signedAmount({ kind, amount }), locale)}
      </span>
      {author !== undefined && <AuthorAvatar author={author} />}
    </span>
  );
}

/** The avatar of the author of a transaction, after what it moves. */
function AuthorAvatar({ author }: { author: Transaction['createdBy'] }) {
  const { t } = useTranslation('accountant');
  const person = useAuthor(author);

  return (
    <>
      <UserAvatar
        user={person}
        size="sm"
        className="size-5 *:data-[slot=avatar-fallback]:text-[0.5rem]"
      />
      <span className="sr-only">{t('author.by', { name: person.name })}</span>
    </>
  );
}
