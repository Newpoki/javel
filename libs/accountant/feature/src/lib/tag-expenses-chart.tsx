import {
  expensesByTag,
  formatCents,
  isTagPreset,
  matchesTags,
  periodTotal,
  type AccountDetail,
  type Period,
  type Tag,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';

import { RingChart, type RingLegendItem, type RingPart } from './ring-chart.tsx';

/** How many parts the legend names; the others are put together. */
const NAMED = 4;
/** That of what was spent without any tag. */
const UNTAGGED_COLOR = 'color-mix(in oklch, var(--muted-foreground) 45%, transparent)';

/** The colour of a tag, as in its chip. */
function colorOf({ color }: Tag): string {
  return isTagPreset(color) ? `var(--pastel-${color.toLowerCase()})` : color;
}

export type TagExpensesChartProps = {
  account: AccountDetail;
  /** Every tag of the user. */
  tags: readonly Tag[];
  /** The tags to show; all of them when empty. */
  tagIds: readonly string[];
  period: Period;
  today: string;
};

/**
 * What was spent with each tag over a period, as the parts of a ring around the total spent: what
 * has no tag first, then the tags, the most first. The legend names the biggest parts only.
 */
export function TagExpensesChart({ account, tags, tagIds, period, today }: TagExpensesChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const parts: RingPart[] = expensesByTag(account.transactions, period, tags, tagIds).map(
    ({ tag, total }) => ({
      key: tag?.id ?? 'none',
      label: tag?.name ?? t('tagExpenses.none'),
      amount: total,
      color: tag === null ? UNTAGGED_COLOR : colorOf(tag),
    }),
  );
  const biggest = parts.filter(({ amount }) => amount > 0).toSorted((a, b) => b.amount - a.amount);
  const others = biggest.slice(NAMED);
  const legend: RingLegendItem[] = [
    ...biggest.slice(0, NAMED),
    ...(others.length === 0
      ? []
      : [
          {
            key: 'others',
            label: t('tagExpenses.others', { count: others.length }),
            amount: others.reduce((total, { amount }) => total + amount, 0),
          },
        ]),
  ];
  const spent = periodTotal(
    account.transactions.filter((entry) => matchesTags(entry, tagIds)),
    'EXPENSE',
    period,
    today,
  ).total;

  return (
    <RingChart
      parts={parts}
      legend={legend}
      summary={t('tagExpenses.summary', {
        parts: legend
          .map(({ label, amount }) =>
            t('tagExpenses.part', { label, amount: formatCents(amount, locale) }),
          )
          .join(', '),
      })}
      center={
        <>
          <span className="text-base font-semibold tabular-nums @lg:text-lg">
            {formatCents(spent, locale)}
          </span>
          <span className="text-xs text-muted-foreground">{t('tagExpenses.spent')}</span>
        </>
      }
      empty={t('transactions.empty.EXPENSE')}
    />
  );
}
