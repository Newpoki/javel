import {
  formatCents,
  matchesTags,
  recurringExpenses,
  type AccountDetail,
  type Period,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { RingChart } from './ring-chart.tsx';

/** Recurrences apart; the rest with the colour of expenses. */
const COLORS = { recurring: 'var(--pastel-purple)', oneOff: 'var(--pastel-orange)' };

export type RecurringExpenseChartProps = {
  account: AccountDetail;
  /** Only counts the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
};

/**
 * What recurrences spent over a period beside the rest, transfers included, as the two parts of
 * a ring, then what was spent in all.
 */
export function RecurringExpenseChart({ account, tagIds, period }: RecurringExpenseChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const totals = recurringExpenses(
    account.transactions.filter((entry) => matchesTags(entry, tagIds)),
    period,
  );
  const keys = ['recurring', 'oneOff'] as const;

  return (
    <RingChart
      parts={keys.map((key) => ({
        key,
        label: t(`recurringExpenses.${key}`),
        amount: totals[key],
        color: COLORS[key],
      }))}
      summary={t('recurringExpenses.summary', {
        recurring: formatCents(totals.recurring, locale),
        oneOff: formatCents(totals.oneOff, locale),
      })}
      footer={{
        label: t('recurringExpenses.total'),
        value: formatCents(totals.recurring + totals.oneOff, locale),
      }}
      empty={t('recurringExpenses.empty')}
    />
  );
}
