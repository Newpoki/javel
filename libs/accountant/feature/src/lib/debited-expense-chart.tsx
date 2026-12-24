import {
  debitedExpenses,
  formatCents,
  matchesTags,
  type AccountDetail,
  type Period,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { RingChart } from './ring-chart.tsx';

/** What is debited with the green of its check mark in the list. */
const COLORS = { waiting: 'var(--pastel-yellow)', debited: 'var(--pastel-green)' };

export type DebitedExpenseChartProps = {
  account: AccountDetail;
  /** Only counts the transactions with any of these tags; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/**
 * What was spent over a period that the bank did not debit yet, those to come included, beside what
 * it did, as the two parts of a ring with how many expenses each has, then what was spent in all.
 */
export function DebitedExpenseChart({ account, tagIds, period, today }: DebitedExpenseChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const shares = debitedExpenses(
    account.transactions.filter((entry) => matchesTags(entry, tagIds)),
    period,
    today,
  );
  const keys = ['waiting', 'debited'] as const;

  return (
    <RingChart
      parts={keys.map((key) => ({
        key,
        label: t(`debitedExpenses.${key}`, { number: shares[key].count }),
        amount: shares[key].total,
        color: COLORS[key],
      }))}
      summary={t('debitedExpenses.summary', {
        waiting: formatCents(shares.waiting.total, locale),
        debited: formatCents(shares.debited.total, locale),
      })}
      footer={{
        label: t('recurringExpenses.total'),
        value: formatCents(shares.waiting.total + shares.debited.total, locale),
      }}
      empty={t('recurringExpenses.empty')}
    />
  );
}
