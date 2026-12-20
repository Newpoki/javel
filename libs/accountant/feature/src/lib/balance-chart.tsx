import {
  filteredSeries,
  formatCents,
  type AccountDetail,
  type BalancePoint,
  type Period,
  type TransactionFilters,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { ChartContainer, ChartTooltipCard } from '@javel/shared-ui/components/chart';
import { dateOfDay, formatDay, formatShortDay } from '@javel/shared-utils/days';
import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';

/** Both lines are the same amount: only their stroke tells what is expected from what is. */
const COLORS = { balance: 'var(--highlight)' };
const STROKE = 'var(--color-balance)';
const EXPECTED_DASHES = '4 4';

export type BalanceChartProps = {
  account: AccountDetail;
  filters: TransactionFilters;
  period: Period;
  today: string;
};

/** What the chart draws, hence its texts: the balance, what a kind adds up to, or both kinds. */
export function chartView({ kind, tagIds }: TransactionFilters) {
  return kind === 'ALL' && tagIds.length > 0 ? 'NET' : kind;
}

/**
 * How the balance of an account goes over a period, or what the filtered transactions add up to,
 * dashed for the days to come.
 */
export function BalanceChart({ account, filters, period, today }: BalanceChartProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const points = filteredSeries(account, filters, period, today);
  const view = chartView(filters);
  const balances = points.map(({ actual, expected }) => actual ?? expected ?? 0);
  const hasActual = points.some(({ actual }) => actual !== null);
  const hasExpected = points.some(({ expected }) => expected !== null);
  // A line needs two points: a lone one shows as a dot.
  const dot = points.length === 1;
  const line = {
    type: 'linear',
    stroke: STROKE,
    strokeWidth: 2,
    dot,
    activeDot: { r: 4 },
    isAnimationActive: false,
  } as const;

  return (
    <div className="flex flex-col gap-2">
      <ChartContainer
        role="figure"
        aria-label={t(`chart.${view}.summary`, {
          start: formatCents(balances[0] ?? 0, locale),
          end: formatCents(balances.at(-1) ?? 0, locale),
        })}
        colors={COLORS}
        className="aspect-auto h-60 w-full"
      >
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={32}
            tickFormatter={(day: string) => formatShortDay(dateOfDay(day), locale)}
          />
          <YAxis
            width="auto"
            tickLine={false}
            axisLine={false}
            tickMargin={4}
            tickFormatter={(cents: number) =>
              formatCents(cents, locale, { minimumFractionDigits: 0 })
            }
          />
          {Math.min(...balances) < 0 && <ReferenceLine y={0} />}
          <Tooltip
            isAnimationActive={false}
            content={({ active, label }) => {
              const point = points.find(({ day }) => day === label);
              return active && point !== undefined ? (
                <BalanceTooltip point={point} view={view} />
              ) : null;
            }}
          />
          <Line dataKey="actual" {...line} />
          <Line dataKey="expected" strokeDasharray={EXPECTED_DASHES} {...line} />
        </LineChart>
      </ChartContainer>
      {hasActual && hasExpected && (
        <ul className="flex justify-center gap-4 text-xs text-muted-foreground">
          <LegendItem label={t(`chart.${view}.actual`)} />
          <LegendItem label={t(`chart.${view}.expected`)} dashes={EXPECTED_DASHES} />
        </ul>
      )}
    </div>
  );
}

function BalanceTooltip({
  point: { day, actual, expected },
  view,
}: {
  point: BalancePoint;
  view: ReturnType<typeof chartView>;
}) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();

  return (
    <ChartTooltipCard
      title={formatDay(dateOfDay(day), locale)}
      items={[
        {
          key: 'balance',
          label: t(`chart.${view}.${actual === null ? 'expected' : 'actual'}`),
          value: formatCents(actual ?? expected ?? 0, locale),
          color: STROKE,
        },
      ]}
    />
  );
}

function LegendItem({ label, dashes }: { label: string; dashes?: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <svg width="20" height="2" aria-hidden>
        <line
          x1="0"
          y1="1"
          x2="20"
          y2="1"
          stroke={COLORS.balance}
          strokeWidth="2"
          strokeDasharray={dashes}
        />
      </svg>
      {label}
    </li>
  );
}
