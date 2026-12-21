import { formatCents } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { ChartContainer, ChartTooltipCard } from '@javel/shared-ui/components/chart';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';

/** A part of a ring, the size of its amount. */
export type RingPart = { key: string; label: string; amount: number; color: string };

/** A line of the legend: a part, or several put together without a colour of their own. */
export type RingLegendItem = { key: string; label: string; amount: number; color?: string };

export type RingChartProps = {
  /** In their order around the ring, clockwise from the top; those of no amount are left out. */
  parts: readonly RingPart[];
  /** Every part, even of no amount, when left out. */
  legend?: readonly RingLegendItem[];
  /** What the ring tells, for those who cannot see it. */
  summary: string;
  /** Under the legend, apart: what the parts make together, when the ring has any. */
  footer: { label: string; value: string };
  /** In the middle of the ring, then grey, when it has none. */
  empty: string;
};

/** Amounts as the parts of a ring, each with its share beside it and under the pointer. */
export function RingChart({ parts, legend, summary, footer, empty }: RingChartProps) {
  const { locale } = useLocale();
  const shown = parts.filter(({ amount }) => amount > 0);
  const sum = shown.reduce((total, { amount }) => total + amount, 0);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const shareOf = (amount: number) => {
    if (sum === 0) {
      return null;
    }
    // Some of it, however little, is never 0 %.
    const share = amount / sum;
    return share > 0 && share < 0.005 ? `< ${percent.format(0.01)}` : percent.format(share);
  };

  return (
    // Side by side unless its card is as narrow as a phone, the ring smaller in a narrow card.
    <div className="@container w-full">
      <div className="flex flex-col items-center gap-6 @sm:flex-row @sm:justify-center @lg:gap-10">
        <div className="relative size-48 shrink-0 @sm:size-40 @lg:size-48">
          <ChartContainer
            role="figure"
            aria-label={summary}
            colors={{}}
            className="aspect-square size-full"
          >
            <PieChart>
              {sum > 0 && (
                <Tooltip
                  isAnimationActive={false}
                  // Above what is written in the middle of the ring.
                  wrapperStyle={{ zIndex: 10 }}
                  content={({ active, payload }) => {
                    const part = shown.find(({ key }) => key === payload[0]?.name);
                    return active && part !== undefined ? (
                      <ChartTooltipCard
                        title={part.label}
                        items={[
                          {
                            key: part.key,
                            label: shareOf(part.amount) ?? '',
                            value: formatCents(part.amount, locale),
                            color: part.color,
                          },
                        ]}
                      />
                    ) : null;
                  }}
                />
              )}
              <Pie
                data={sum > 0 ? shown : [{ key: 'none', amount: 1 }]}
                dataKey="amount"
                nameKey="key"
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
                  shown.map(({ key, color }) => <Cell key={key} fill={color} />)
                ) : (
                  <Cell fill="var(--muted)" />
                )}
              </Pie>
            </PieChart>
          </ChartContainer>
          {/* Amounts of any length would not fit in its middle: they stay beside it. */}
          {sum === 0 && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-xs leading-tight text-muted-foreground">
              {empty}
            </p>
          )}
        </div>
        <dl className="flex w-full max-w-xs min-w-0 flex-col gap-3 text-sm @sm:flex-1">
          {(legend ?? parts).map(({ key, label, amount, color }) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
                <span
                  className={cn(
                    'size-2.5 shrink-0 rounded-[3px]',
                    color === undefined && 'border border-dashed border-muted-foreground',
                  )}
                  style={{ backgroundColor: color }}
                  aria-hidden
                />
                <span className="truncate" title={label}>
                  {label}
                </span>
              </dt>
              <dd className="shrink-0 text-right font-medium tabular-nums">
                {formatCents(amount, locale)}
                {shareOf(amount) !== null && (
                  <span className="ml-2 font-normal text-muted-foreground">{shareOf(amount)}</span>
                )}
              </dd>
            </div>
          ))}
          {sum > 0 && (
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <dt className="truncate font-medium">{footer.label}</dt>
              <dd className="shrink-0 text-right font-semibold tabular-nums">{footer.value}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

/** Placeholder of {@link RingChart}. */
export function RingChartSkeleton() {
  return (
    <div className="@container w-full">
      <div className="flex flex-col items-center gap-6 @sm:flex-row @sm:justify-center @lg:gap-10">
        <Skeleton className="size-48 shrink-0 rounded-full @sm:size-40 @lg:size-48" />
        <div className="flex w-full max-w-xs flex-col gap-3 @sm:flex-1">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
        </div>
      </div>
    </div>
  );
}
