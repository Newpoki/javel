import { domAnimation, LazyMotion, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useId } from 'react';
import { Area } from 'recharts';

const REVEAL = { duration: 1, ease: [0, 0.7, 0.5, 1] } as const;

export type AreaSeriesProps = {
  /** Key of the values in the data of the chart. */
  dataKey: string;
  color: string;
  /** Under the line: its colour fading out, or thin stripes of it. */
  variant?: 'gradient' | 'lines';
  strokeDasharray?: string;
  /** Marks every point, for a series too short to make a line. */
  dot?: boolean;
};

/**
 * A line over a tinted area, for an `AreaChart` of Recharts, uncovered from left to right as it
 * first shows unless the device asks for less motion. Adapted from EvilCharts (see `licenses/`).
 */
export function AreaSeries({
  dataKey,
  color,
  variant = 'gradient',
  strokeDasharray,
  dot = false,
}: AreaSeriesProps) {
  // Only what an SVG reference accepts.
  const id = useId().replaceAll(/[^\w-]/gu, '');
  const still = useReducedMotion() === true;

  return (
    <>
      <defs>
        {variant === 'gradient' ? (
          <linearGradient
            id={`${id}-fill`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="0"
            y2="100%"
          >
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        ) : (
          <pattern
            id={`${id}-fill`}
            patternUnits="userSpaceOnUse"
            width="5"
            height="5"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="5" stroke={color} strokeOpacity={0.35} />
          </pattern>
        )}
        {!still && (
          <mask
            id={`${id}-reveal`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            <LazyMotion features={domAnimation}>
              <m.rect
                width="100%"
                height="100%"
                fill="white"
                style={{ originX: 0 }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={REVEAL}
              />
            </LazyMotion>
          </mask>
        )}
      </defs>
      <Area
        type="linear"
        dataKey={dataKey}
        stroke={color}
        strokeWidth={2}
        fill={`url(#${id}-fill)`}
        fillOpacity={1}
        dot={dot}
        activeDot={{ r: 4 }}
        // The mask uncovers the line and its area together instead.
        isAnimationActive={false}
        {...(strokeDasharray === undefined ? {} : { strokeDasharray })}
        {...(still ? {} : { style: { mask: `url(#${id}-reveal)` } })}
      />
    </>
  );
}
