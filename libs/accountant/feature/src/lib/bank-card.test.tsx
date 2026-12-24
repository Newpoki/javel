import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { BankCard } from './bank-card.tsx';

const renderCard = (skin: string, lastDigits: string) =>
  render(
    <I18nProvider i18n={createTestI18n({ accountant: fr })}>
      <BankCard skin={skin} holderName="Ada Lovelace" lastDigits={lastDigits} />
    </I18nProvider>,
  );

describe('BankCard', () => {
  it('shows the last digits only, the rest of the number and the expiry date hidden', () => {
    renderCard('caisse-epargne-platinum', '012');

    const card = screen.getByRole('img', {
      name: 'Caisse d’Épargne Platinum, carte finissant par 012',
    });
    expect(card).toHaveTextContent('XXXX XXXX XXXX X012');
    expect(card).toHaveTextContent('XX / XX');
    expect(card).toHaveTextContent('Ada Lovelace');
    expect(card).toHaveTextContent('VISA');
  });

  it('hides the digits that are not typed yet', () => {
    renderCard('blue', '1');

    expect(screen.getByRole('img')).toHaveTextContent('XXXX XXXX XXXX XXX1');
  });

  it('shows the default skin instead of one that is no longer offered', () => {
    renderCard('gone', '123');

    expect(
      screen.getByRole('img', { name: 'Carte noire, carte finissant par 123' }),
    ).toBeInTheDocument();
  });
});
