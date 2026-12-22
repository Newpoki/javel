import { cn } from 'cn';
import type { ComponentProps, ReactElement } from 'react';
import { ResponsiveContainer } from 'recharts';

export type ChartContainerProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** Colour of each series, given to the chart as `var(--color-<key>)`. */
  colors: Record<string, string>;
  /** A chart of Recharts. */
  children: ReactElement;
};

/** Size of a chart until it is measured, so that it shows at once. */
const INITIAL_SIZE = { width: 320, height: 200 };

/** Frame of a chart of Recharts, after shadcn/ui: gives it its size, its colours and its texts. */
export function ChartContainer({
  colors,
  className,
  style,
  children,
  ...props
}: ChartContainerProps) {
  const variables: Record<string, string> = Object.fromEntries(
    Object.entries(colors).map(([key, color]) => [`--color-${key}`, color]),
  );

  return (
    <div
      data-slot="chart"
      className={cn(
        'flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick-value]:fill-muted-foreground! [&_.recharts-cartesian-grid_line]:stroke-border [&_.recharts-reference-line_line]:stroke-muted-foreground [&_.recharts-sector]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-tooltip-cursor]:stroke-border',
        className,
      )}
      style={{ ...variables, ...style }}
      {...props}
    >
      <ResponsiveContainer initialDimension={INITIAL_SIZE}>{children}</ResponsiveContainer>
    </div>
  );
}

export type ChartTooltipCardProps = {
  title: string;
  items: readonly { key: string; label: string; value: string; color: string }[];
};

/** What a chart tells about the point under the pointer. */
export function ChartTooltipCard({ title, items }: ChartTooltipCardProps) {
  return (
    <div className="grid min-w-32 gap-1.5 rounded-lg border bg-popover/80 px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl backdrop-blur-sm">
      <div className="font-medium first-letter:uppercase">{title}</div>
      {items.map(({ key, label, value, color }) => (
        <div key={key} className="flex items-center gap-2">
          <span
            className="h-2.5 w-1 shrink-0 rounded-[2px]"
            style={{ backgroundColor: color }}
            aria-hidden
          />
          <span className="flex-1 text-muted-foreground">{label}</span>
          <span className="font-medium tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}
