import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { RingChart, type RingChartProps } from './ring-chart.tsx';

const part = (key: string, amount: number) => ({ key, label: key, amount, color: 'red' });
const PARTS = [part('Rent', 6000), part('Food', 3000), part('Books', 700), part('Gifts', 300)];
const [rent, food] = PARTS;
const LEGEND = [
  ...(rent === undefined || food === undefined ? [] : [rent, food]),
  { key: 'others', label: 'Others', amount: 1000 },
];

function ringOf(props: Partial<RingChartProps> = {}) {
  return (
    <RingChart
      parts={PARTS}
      summary="Expenses"
      footer={{ label: 'Total', value: '100' }}
      empty="Nothing"
      {...props}
    />
  );
}

const sectors = () => [
  ...screen.getByRole('figure').querySelectorAll<SVGPathElement>('path.recharts-sector'),
];
/** The parts standing out, by their position. */
const standingOut = () =>
  sectors().flatMap((sector, index) => (sector.getAttribute('opacity') === '1' ? [index] : []));
const legendItem = (name: RegExp) => screen.getByRole('button', { name });

async function renderRing(props: Partial<RingChartProps> = {}) {
  const view = renderWithI18n(ringOf(props), { resources: {} });
  await vi.waitFor(() => {
    expect(sectors()).toHaveLength((props.parts ?? PARTS).length);
  });
  return view;
}

// Without its opening, the ring is whole at once.
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RingChart', () => {
  it('brings out the part chosen in the legend, until chosen again', async () => {
    await renderRing();
    expect(standingOut()).toEqual([0, 1, 2, 3]);

    await userEvent.click(legendItem(/^Food/u));
    expect(standingOut()).toEqual([1]);
    expect(legendItem(/^Food/u)).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(legendItem(/^Rent/u));
    expect(standingOut()).toEqual([0]);
    expect(legendItem(/^Food/u)).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(legendItem(/^Rent/u));
    expect(standingOut()).toEqual([0, 1, 2, 3]);
  });

  it('brings out the part clicked on the ring, in the legend too', async () => {
    await renderRing();
    const [, second] = sectors();
    await userEvent.click(second ?? document.body);

    expect(standingOut()).toEqual([1]);
    expect(legendItem(/^Food/u)).toHaveAttribute('aria-pressed', 'true');
  });

  it('brings out together the parts the legend puts together', async () => {
    await renderRing({ legend: LEGEND });
    await userEvent.click(legendItem(/^Others/u));
    expect(standingOut()).toEqual([2, 3]);

    await userEvent.click(legendItem(/^Others/u));
    const [, , , last] = sectors();
    await userEvent.click(last ?? document.body);
    expect(standingOut()).toEqual([2, 3]);
  });

  it('does not offer to choose what has no amount', async () => {
    renderWithI18n(ringOf({ parts: [part('Rent', 6000), part('Food', 0)] }), { resources: {} });

    expect(legendItem(/^Food/u)).toBeDisabled();
  });

  it('brings every part back once the one chosen is gone', async () => {
    const { rerender } = await renderRing();
    await userEvent.click(legendItem(/^Food/u));
    rerender(ringOf({ parts: PARTS.filter(({ key }) => key !== 'Food') }));

    expect(standingOut()).toEqual([0, 1, 2]);
  });
});
