import { useId } from 'react';
import { Pie, Sector, type PieSectorShapeProps } from 'recharts';

export type PieSeriesProps = {
  /** In their order around the ring, clockwise from the top. */
  parts: readonly { key: string; amount: number; color: string }[];
};

/**
 * The parts of a ring, for a `PieChart` of Recharts: rounded, apart from each other, each with a
 * gradient of its colour. Adapted from EvilCharts (see `licenses/`).
 */
export function PieSeries({ parts }: PieSeriesProps) {
  // Only what an SVG reference accepts; parts by their position, as their keys may be anything.
  const id = useId().replaceAll(/[^\w-]/gu, '');

  return (
    <>
      <defs>
        {parts.map(({ key, color }, index) => (
          <linearGradient key={key} id={`${id}-${String(index)}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={`color-mix(in oklab, ${color} 65%, var(--card))`} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        ))}
      </defs>
      <Pie
        data={[...parts]}
        dataKey="amount"
        nameKey="key"
        innerRadius="68%"
        outerRadius="100%"
        startAngle={90}
        endAngle={-270}
        cornerRadius={6}
        // A lone part closes the ring.
        paddingAngle={parts.length > 1 ? 3 : 0}
        strokeWidth={0}
        shape={({
          index,
          cx,
          cy,
          innerRadius,
          outerRadius,
          startAngle,
          endAngle,
          cornerRadius,
        }: PieSectorShapeProps) => (
          <Sector
            {...{ cx, cy, innerRadius, outerRadius, startAngle, endAngle }}
            cornerRadius={cornerRadius ?? 0}
            fill={`url(#${id}-${String(index)})`}
            stroke="none"
          />
        )}
      />
    </>
  );
}
