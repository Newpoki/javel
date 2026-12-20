import { formatCents, signedAmount, type Tag, type Transaction } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { cn } from '@javel/shared-utils';

import { TagChip } from './tag-chip.tsx';
import { TransactionIcon } from './transaction-icon.tsx';

export type TransactionSummaryProps = {
  transaction: Pick<Transaction, 'kind' | 'label' | 'amount'> & {
    tags: readonly Pick<Tag, 'name' | 'color'>[];
  };
};

/** A transaction on a line: its label, its tags and what it moves. */
export function TransactionSummary({
  transaction: { kind, label, amount, tags },
}: TransactionSummaryProps) {
  const { locale } = useLocale();

  return (
    <span className="flex min-h-14 items-center gap-3 px-4 py-2">
      <TransactionIcon kind={kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium break-words">{label}</span>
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
    </span>
  );
}
