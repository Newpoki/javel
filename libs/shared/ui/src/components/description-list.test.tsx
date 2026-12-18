import { render, screen } from '@testing-library/react';

import { DescriptionItem, DescriptionList } from './description-list.tsx';

describe('DescriptionList', () => {
  it('ties each value to its label', () => {
    render(
      <DescriptionList>
        <DescriptionItem term="Bundler">Vite</DescriptionItem>
      </DescriptionList>,
    );

    expect(screen.getByRole('term')).toHaveTextContent('Bundler');
    expect(screen.getByRole('definition')).toHaveTextContent('Vite');
  });
});
