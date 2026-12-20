import { balanceOn, formatCents, monthIncome, type AccountDetail } from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { dateOfDay } from '@javel/shared-utils/days';
import { useId } from 'react';

import { BalanceAmount } from './balance-amount.tsx';

/** What an account holds today, then the money in of the current month, whatever the period. */
export function BalanceSummary({ account, today }: { account: AccountDetail; today: string }) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const incomeId = useId();
  const { received, upcoming } = monthIncome(account.transactions, today);
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(dateOfDay(today));
  const tiles = [
    { key: 'received', label: t('income.received'), cents: received },
    { key: 'upcoming', label: t('income.upcoming'), cents: upcoming },
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl>
        <dt className="text-sm text-muted-foreground">{t('account.balance')}</dt>
        <dd className="text-4xl font-semibold">
          <BalanceAmount cents={balanceOn(account, today)} />
        </dd>
      </dl>
      <section aria-labelledby={incomeId} className="flex flex-col gap-2">
        <h2 id={incomeId} className="text-sm font-medium">
          {t('income.title', { month })}
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          {tiles.map(({ key, label, cents }) => (
            <Card key={key} className="gap-1 px-4 py-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatCents(cents, locale)}</dd>
            </Card>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** Placeholder of {@link BalanceSummary}. */
export function BalanceSummarySkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Skeleton className="h-5 w-24" />
        <Skeleton className="mt-1 h-9 w-40" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-17 rounded-xl" />
          <Skeleton className="h-17 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
