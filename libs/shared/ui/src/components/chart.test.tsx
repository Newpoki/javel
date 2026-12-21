import { render, screen } from '@testing-library/react';
import { Line, LineChart } from 'recharts';

import { installChartStubs } from '../testing.ts';
import { ChartContainer, ChartTooltipCard } from './chart.tsx';

beforeAll(installChartStubs);

describe('ChartContainer', () => {
  it('draws its chart with the colours of its series', () => {
    const { container } = render(
      <ChartContainer colors={{ balance: 'red' }} role="img" aria-label="Balance">
        <LineChart data={[{ balance: 1 }, { balance: 2 }]}>
          <Line dataKey="balance" stroke="var(--color-balance)" isAnimationActive={false} />
        </LineChart>
      </ChartContainer>,
    );

    expect(
      screen.getByRole('img', { name: 'Balance' }).style.getPropertyValue('--color-balance'),
    ).toBe('red');
    expect(container.querySelector('path.recharts-line-curve')).toHaveAttribute(
      'stroke',
      'var(--color-balance)',
    );
  });
});

describe('ChartTooltipCard', () => {
  it('tells the value of each series', () => {
    render(
      <ChartTooltipCard
        title="4 December"
        items={[{ key: 'balance', label: 'Balance', value: '€12', color: 'red' }]}
      />,
    );

    expect(screen.getByText('4 December')).toBeInTheDocument();
    expect(screen.getByText('Balance').nextSibling).toHaveTextContent('€12');
  });
});
