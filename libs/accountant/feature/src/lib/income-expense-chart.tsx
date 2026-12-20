import {
  formatCents,
  matchesTags,
  periodTotal,
  type AccountDetail,
  type Period,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { RingChart } from './ring-chart.tsx';

/** Those of the icons of incomes and expenses. */
const COLORS = { INCOME: 'var(--pastel-green)', EXPENSE: 'var(--pastel-orange)' };

export type IncomeExpenseChartProps = {
  account: AccountDetail;
  /** Only counts the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/**
 * What came in beside what went out over a period, as the two parts of a ring around their
 * difference: the totals above it, those to come included.
 */
export function IncomeExpenseChart({ account, tagIds, period, today }: IncomeExpenseChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const transactions = account.transactions.filter((entry) => matchesTags(entry, tagIds));
  const incomes = periodTotal(transactions, 'INCOME', period, today).total;
  const expenses = periodTotal(transactions, 'EXPENSE', period, today).total;
  const difference = formatCents(incomes - expenses, locale, { signDisplay: 'exceptZero' });
  const parts = [
    { key: 'INCOME', amount: incomes },
    { key: 'EXPENSE', amount: expenses },
  ] as const;

  return (
    <RingChart
      parts={parts.map(({ key, amount }) => ({
        key,
        label: t(`chart.${key}.actual`),
        amount,
        color: COLORS[key],
      }))}
      summary={t('incomeExpense.summary', {
        incomes: formatCents(incomes, locale),
        expenses: formatCents(expenses, locale),
        difference,
      })}
      center={
        <>
          <span className="text-base font-semibold tabular-nums @lg:text-lg">{difference}</span>
          <span className="text-xs text-muted-foreground">{t('incomeExpense.difference')}</span>
        </>
      }
      empty={t('incomeExpense.empty')}
    />
  );
}
