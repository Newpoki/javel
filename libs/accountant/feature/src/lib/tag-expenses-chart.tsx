import {
  expensesByTag,
  formatCents,
  type AccountDetail,
  type Period,
  type Tag,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';

import { TagChip, tagLook } from './tag-chip.tsx';

export type TagExpensesChartProps = {
  account: AccountDetail;
  /** Every tag of the user. */
  tags: readonly Tag[];
  /** The tags to show; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
};

/** The bar of what was spent without any tag. */
const UNTAGGED = { className: 'bg-muted-foreground/40', style: undefined };

/** What was spent with each tag over a period, as bars the length of the most spent. */
export function TagExpensesChart({ account, tags, tagIds, period }: TagExpensesChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const rows = expensesByTag(account.transactions, period, tags, tagIds);
  const most = Math.max(0, ...rows.map(({ total }) => total));

  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {t('transactions.empty.EXPENSE')}
      </p>
    );
  }
  return (
    <ul aria-label={t('tagExpenses.title')} className="flex flex-col gap-3">
      {rows.map(({ tag, total }) => {
        const look = tag === null ? UNTAGGED : tagLook(tag.color);
        return (
          <li
            key={tag?.id ?? 'none'}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_5.5rem]"
          >
            <span className="min-w-0">
              {tag === null ? (
                <span className="text-sm text-muted-foreground">{t('tagExpenses.none')}</span>
              ) : (
                <TagChip tag={tag} />
              )}
            </span>
            <span className="text-right text-sm font-medium tabular-nums sm:order-last">
              {formatCents(total, locale)}
            </span>
            <span className="col-span-2 h-2.5 rounded-[4px] bg-muted sm:col-span-1" aria-hidden>
              {total > 0 && (
                <span
                  className={cn('block h-full min-w-1 rounded-[4px]', look.className)}
                  style={{ ...look.style, width: `${(total / most) * 100}%` }}
                />
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const ROWS = ['first', 'second', 'third'] as const;

/** Placeholder of {@link TagExpensesChart}. */
export function TagExpensesChartSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {ROWS.map((row) => (
        <Skeleton key={row} className="h-6 w-full" />
      ))}
    </div>
  );
}
