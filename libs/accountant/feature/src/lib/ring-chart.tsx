import { formatCents } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { ChartContainer, ChartTooltipCard } from '@javel/shared-ui/components/chart';
import { PieSeries } from '@javel/shared-ui/components/pie-series';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { useState } from 'react';
import { PieChart, Tooltip } from 'recharts';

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

/**
 * Amounts as the parts of a ring, each with its share beside it and under the pointer. Choosing
 * one, on the ring or in the legend, brings it out; choosing it again brings them all back.
 */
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

  const items = legend ?? parts;
  /** The line of the legend a part is in: its own, or that of those put together. */
  const itemOf = (partKey: string) =>
    items.find(({ key }) => key === partKey) ?? items.find(({ color }) => color === undefined);
  const [chosen, setChosen] = useState<string | null>(null);
  // What was chosen may be gone with another period or other filters.
  const selected = items.find(({ key, amount }) => key === chosen && amount > 0)?.key;
  const toggle = (key: string | undefined) => {
    setChosen(key === undefined || key === selected ? null : key);
  };
  const highlighted =
    selected === undefined
      ? undefined
      : shown.map(({ key }) => key).filter((key) => itemOf(key)?.key === selected);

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
              <PieSeries
                parts={sum > 0 ? shown : [{ key: 'none', amount: 1, color: 'var(--muted)' }]}
                highlighted={highlighted}
                onSelect={
                  sum > 0
                    ? (key) => {
                        toggle(itemOf(key)?.key);
                      }
                    : undefined
                }
              />
            </PieChart>
          </ChartContainer>
          {/* Amounts of any length would not fit in its middle: they stay beside it. */}
          {sum === 0 && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-xs leading-tight text-muted-foreground">
              {empty}
            </p>
          )}
        </div>
        <div className="w-full max-w-xs min-w-0 text-sm @sm:flex-1">
          <ul>
            {items.map(({ key, label, amount, color }) => (
              <li key={key}>
                <button
                  type="button"
                  aria-pressed={key === selected}
                  disabled={amount === 0}
                  onClick={() => {
                    toggle(key);
                  }}
                  className={cn(
                    '-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left outline-none transition-opacity duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 enabled:cursor-pointer motion-reduce:transition-none',
                    selected !== undefined && key !== selected && 'opacity-40',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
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
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatCents(amount, locale)}
                    {shareOf(amount) !== null && (
                      <span className="ml-2 font-normal text-muted-foreground">
                        {shareOf(amount)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {sum > 0 && (
            <div className="mt-1.5 flex items-center justify-between gap-3 border-t pt-3">
              <span className="truncate font-medium">{footer.label}</span>
              <span className="shrink-0 font-semibold tabular-nums">{footer.value}</span>
            </div>
          )}
        </div>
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
