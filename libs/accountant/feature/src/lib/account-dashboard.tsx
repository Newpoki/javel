import type { AccountDetail, KindFilter, Period, Tag } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardContent, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { BalanceChart, chartView } from './balance-chart.tsx';
import { IncomeExpenseChart } from './income-expense-chart.tsx';
import { PeriodTotals, PeriodTotalsSkeleton } from './period-totals.tsx';
import { RecurringExpenseChart } from './recurring-expense-chart.tsx';
import { RingChartSkeleton } from './ring-chart.tsx';
import { TagExpensesChart } from './tag-expenses-chart.tsx';

export type AccountDashboardProps = {
  account: AccountDetail;
  /** Every tag of the user. */
  tags: readonly Tag[];
  /** Only counts the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/**
 * The totals of an account over a period, then how its balance, incomes and expenses went, and
 * how much more came in than went out, how much of it recurrences spent and what was spent with
 * each tag.
 */
export function AccountDashboard({ account, tags, tagIds, period, today }: AccountDashboardProps) {
  const { t } = useTranslation('accountant');
  const chart = { account, period, today };

  return (
    <div className="flex flex-col gap-4">
      <PeriodTotals account={account} tagIds={tagIds} period={period} today={today} />
      <ChartCard kind="ALL" tagIds={tagIds} {...chart} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard kind="INCOME" tagIds={tagIds} {...chart} />
        <ChartCard kind="EXPENSE" tagIds={tagIds} {...chart} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <IncomeExpenseCard tagIds={tagIds} {...chart} />
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t('recurringExpenses.title')}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RecurringExpenseChart account={account} tagIds={tagIds} period={period} />
          </CardContent>
        </Card>
      </div>
      {/* Its legend, of every tag, is the longest. */}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('tagExpenses.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TagExpensesChart
            account={account}
            tags={tags}
            tagIds={tagIds}
            period={period}
            today={today}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function IncomeExpenseCard(props: Omit<AccountDashboardProps, 'tags'>) {
  const { t } = useTranslation('accountant');

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('incomeExpense.title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <IncomeExpenseChart {...props} />
      </CardContent>
    </Card>
  );
}

function ChartCard({
  kind,
  tagIds,
  ...chart
}: Omit<AccountDashboardProps, 'tags' | 'tagIds'> & {
  kind: KindFilter;
  tagIds: readonly string[];
}) {
  const { t } = useTranslation('accountant');
  const filters = { kind, tagIds };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t(`chart.${chartView(filters)}.title`)}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <BalanceChart filters={filters} {...chart} />
      </CardContent>
    </Card>
  );
}

/** Placeholder of {@link ChartCard}. */
function ChartCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-60 w-full" />
      </CardContent>
    </Card>
  );
}

/** Placeholder of a card with a ring. */
function RingCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <RingChartSkeleton />
      </CardContent>
    </Card>
  );
}

/** Placeholder of {@link AccountDashboard}. */
export function AccountDashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <PeriodTotalsSkeleton />
      <ChartCardSkeleton />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RingCardSkeleton />
        <RingCardSkeleton />
      </div>
      <RingCardSkeleton />
    </div>
  );
}
