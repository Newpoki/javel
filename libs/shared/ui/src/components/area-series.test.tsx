import { render } from '@testing-library/react';
import { AreaChart } from 'recharts';

import { installChartStubs } from '../testing.ts';
import { AreaSeries, type AreaSeriesProps } from './area-series.tsx';
import { ChartContainer } from './chart.tsx';

const reducedMotion = vi.hoisted(() => ({ current: false }));
vi.mock(import('motion/react'), async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => reducedMotion.current,
}));

beforeAll(installChartStubs);
afterEach(() => {
  reducedMotion.current = false;
});

function renderSeries(props: Partial<AreaSeriesProps> = {}) {
  const { container } = render(
    <ChartContainer colors={{}}>
      <AreaChart data={[{ balance: 1 }, { balance: 2 }]}>
        <AreaSeries dataKey="balance" color="red" {...props} />
      </AreaChart>
    </ChartContainer>,
  );
  return container;
}

describe('AreaSeries', () => {
  it('draws its line over a gradient of its colour', () => {
    const container = renderSeries();

    expect(container.querySelector('path.recharts-area-curve')).toHaveAttribute('stroke', 'red');
    const fill = container.querySelector('path.recharts-area-area')?.getAttribute('fill') ?? '';
    const gradient = container.querySelector(fill.slice('url('.length, -1));
    expect(gradient?.tagName).toBe('linearGradient');
  });

  it('draws dashes over stripes', () => {
    const container = renderSeries({ variant: 'lines', strokeDasharray: '4 4' });

    expect(container.querySelector('path.recharts-area-curve')).toHaveAttribute(
      'stroke-dasharray',
      '4 4',
    );
    expect(container.querySelector('pattern')).toBeInTheDocument();
  });

  it('shows at once on devices asking for less motion', () => {
    expect(renderSeries().querySelector('mask')).toBeInTheDocument();

    reducedMotion.current = true;
    expect(renderSeries().querySelector('mask')).not.toBeInTheDocument();
  });
});
