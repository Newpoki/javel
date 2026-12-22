import { useId } from 'react';
import { Pie, Sector, type PieSectorShapeProps } from 'recharts';

export type PieSeriesProps = {
  /** In their order around the ring, clockwise from the top. */
  parts: readonly { key: string; amount: number; color: string }[];
  /** The parts to bring out, the others fading; all of them alike when left out. */
  highlighted?: readonly string[] | undefined;
  /** Called with the key of the part clicked. */
  onSelect?: ((key: string) => void) | undefined;
};

/**
 * The parts of a ring, for a `PieChart` of Recharts: rounded, apart from each other, each with a
 * gradient of its colour. Adapted from EvilCharts (see `licenses/`).
 */
export function PieSeries({ parts, highlighted, onSelect }: PieSeriesProps) {
  // Only what an SVG reference accepts; parts by their position, as their keys may be anything.
  const id = useId().replaceAll(/[^\w-]/gu, '');

  const isFaded = (index: number) => {
    const key = parts[index]?.key;
    return highlighted !== undefined && key !== undefined && !highlighted.includes(key);
  };

  const selection =
    onSelect === undefined
      ? {}
      : {
          className: 'cursor-pointer',
          onClick: (_: unknown, index: number) => {
            const part = parts[index];
            if (part !== undefined) {
              onSelect(part.key);
            }
          },
        };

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
        animationBegin={0}
        animationDuration={800}
        {...selection}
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
            opacity={isFaded(index) ? 0.2 : 1}
            className="transition-opacity duration-200 motion-reduce:transition-none"
          />
        )}
      />
    </>
  );
}
