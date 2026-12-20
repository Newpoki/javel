import type { ComponentProps } from 'react';

/** The pixels of the coin, row by row; a dot is an empty one. */
const PIXELS = [
  '...oooo...',
  '.oollggoo.',
  '.olggggdo.',
  'olggllggdo',
  'olgglgdgdo',
  'olgglgdgdo',
  'olggddggdo',
  '.olggggdo.',
  '.ooggddoo.',
  '...oooo...',
] as const;

const COLORS: Partial<Record<string, string>> = {
  /** Outline. */
  o: '#92400e',
  /** Light. */
  l: '#fef08a',
  /** Gold. */
  g: '#facc15',
  /** Shade. */
  d: '#d97706',
};

const RECTS = PIXELS.flatMap((row, y) =>
  row.split('').flatMap((pixel, x) => {
    const fill = COLORS[pixel];
    return fill === undefined ? [] : [{ key: `${String(x)}-${String(y)}`, x, y, fill }];
  }),
);

/** A gold coin in pixel art, standing for a point. */
export function CoinIcon(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden {...props}>
      {RECTS.map(({ key, ...rect }) => (
        <rect key={key} width="1" height="1" {...rect} />
      ))}
    </svg>
  );
}
