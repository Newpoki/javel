import {
  formatCents,
  matchesTags,
  periodTotal,
  type AccountDetail,
  type Period,
  type TransactionKind,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { TransactionIcon } from './transaction-icon.tsx';
import { UpcomingHelp } from './upcoming-help.tsx';

const KINDS = ['EXPENSE', 'INCOME'] as const satisfies readonly TransactionKind[];

export type PeriodTotalsProps = {
  account: AccountDetail;
  /** Only counts the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/** All that went out of an account and all that came in over a period, side by side. */
export function PeriodTotals({ account, tagIds, period, today }: PeriodTotalsProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const transactions = account.transactions.filter((entry) => matchesTags(entry, tagIds));

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {KINDS.map((kind) => {
        const { total, upcoming } = periodTotal(transactions, kind, period, today);
        return (
          <Card key={kind} className="gap-1 p-3 sm:p-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <TransactionIcon kind={kind} className="size-6" />
              {t(`totals.${kind}`)}
            </dt>
            <dd className="text-xl font-semibold tabular-nums sm:text-2xl">
              {formatCents(total, locale)}
            </dd>
            {upcoming > 0 && (
              <dd className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
                <span>{t('totals.including', { amount: formatCents(upcoming, locale) })}</span>
                {/* In narrow cards, the mark goes to the next line with these words. */}
                <span className="flex items-center gap-1">
                  {t('totals.toCome')}
                  <UpcomingHelp kind={kind} total={total} upcoming={upcoming} />
                </span>
              </dd>
            )}
          </Card>
        );
      })}
    </dl>
  );
}

/** Placeholder of {@link PeriodTotals}. */
export function PeriodTotalsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {KINDS.map((kind) => (
        <Card key={kind} className="gap-1 p-3 sm:p-4">
          <Skeleton className="h-6 w-28 max-w-full" />
          <Skeleton className="h-7 w-24 sm:h-8" />
        </Card>
      ))}
    </div>
  );
}
