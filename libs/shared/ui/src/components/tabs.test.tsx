import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs.tsx';

function Views({ onValueChange }: { onValueChange?: (value: string) => void }) {
  return (
    <Tabs defaultValue="first" onValueChange={onValueChange}>
      <TabsList aria-label="Views">
        <TabsTrigger value="first">First</TabsTrigger>
        <TabsTrigger value="second">Second</TabsTrigger>
      </TabsList>
      <TabsContent value="first">First content</TabsContent>
      <TabsContent value="second">Second content</TabsContent>
    </Tabs>
  );
}

describe('Tabs', () => {
  it('shows the content of the chosen tab only', async () => {
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Views onValueChange={onValueChange} />);

    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('First content');

    await userEvent.click(screen.getByRole('tab', { name: 'Second' }));

    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Second content');
    expect(onValueChange).toHaveBeenCalledWith('second');
  });

  it('moves between tabs with the arrow keys', async () => {
    render(<Views />);

    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'First' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Second' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Second content');
  });
});
