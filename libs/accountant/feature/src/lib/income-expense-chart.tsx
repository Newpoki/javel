import {
  formatCents,
  matchesTags,
  periodTotal,
  type AccountDetail,
  type Period,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { ChartContainer, ChartTooltipCard } from '@javel/shared-ui/components/chart';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';

/** Those of the icons of incomes and expenses. */
const COLORS = { INCOME: 'var(--pastel-green)', EXPENSE: 'var(--pastel-orange)' };
const KINDS = ['INCOME', 'EXPENSE'] as const;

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
  const parts = KINDS.map((kind) => ({
    kind,
    amount: periodTotal(transactions, kind, period, today).total,
  }));
  const totalOf = (kind: (typeof KINDS)[number]) =>
    parts.find((part) => part.kind === kind)?.amount ?? 0;
  const incomes = totalOf('INCOME');
  const expenses = totalOf('EXPENSE');
  const sum = incomes + expenses;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const shareOf = (amount: number) => (sum === 0 ? null : percent.format(amount / sum));
  const difference = formatCents(incomes - expenses, locale, { signDisplay: 'exceptZero' });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-10">
      <div className="relative size-48 shrink-0">
        <ChartContainer
          role="figure"
          aria-label={t('incomeExpense.summary', {
            incomes: formatCents(incomes, locale),
            expenses: formatCents(expenses, locale),
            difference,
          })}
          colors={COLORS}
          className="aspect-square size-full"
        >
          <PieChart>
            {sum > 0 && (
              <Tooltip
                isAnimationActive={false}
                // Above the difference written in the middle of the ring.
                wrapperStyle={{ zIndex: 10 }}
                content={({ active, payload }) => {
                  const part = parts.find(({ kind }) => kind === payload[0]?.name);
                  return active && part !== undefined ? (
                    <ChartTooltipCard
                      title={t(`chart.${part.kind}.actual`)}
                      items={[
                        {
                          key: part.kind,
                          label: shareOf(part.amount) ?? '',
                          value: formatCents(part.amount, locale),
                          color: COLORS[part.kind],
                        },
                      ]}
                    />
                  ) : null;
                }}
              />
            )}
            <Pie
              data={sum > 0 ? parts : [{ kind: 'NONE', amount: 1 }]}
              dataKey="amount"
              nameKey="kind"
              innerRadius="68%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              // A gap of the card between the parts.
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {sum > 0 ? (
                parts.map(({ kind }) => <Cell key={kind} fill={COLORS[kind]} />)
              ) : (
                <Cell fill="var(--muted)" />
              )}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          {sum > 0 ? (
            <>
              <span className="text-lg font-semibold tabular-nums">{difference}</span>
              <span className="text-xs text-muted-foreground">{t('incomeExpense.difference')}</span>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">{t('incomeExpense.empty')}</span>
          )}
        </div>
      </div>
      <dl className="flex w-full max-w-xs flex-col gap-3 text-sm">
        {parts.map(({ kind, amount }) => (
          <div key={kind} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <span
                className="size-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: COLORS[kind] }}
                aria-hidden
              />
              {t(`chart.${kind}.actual`)}
            </dt>
            <dd className="text-right font-medium tabular-nums">
              {formatCents(amount, locale)}
              {shareOf(amount) !== null && (
                <span className="ml-2 font-normal text-muted-foreground">{shareOf(amount)}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Placeholder of {@link IncomeExpenseChart}. */
export function IncomeExpenseChartSkeleton() {
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-10">
      <Skeleton className="size-48 shrink-0 rounded-full" />
      <div className="flex w-full max-w-xs flex-col gap-3">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
      </div>
    </div>
  );
}
