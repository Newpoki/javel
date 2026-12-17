import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { SwCouponPage } from './sw-coupon-page.tsx';

describe('SwCouponPage', () => {
  it('shows its title in French', () => {
    renderWithI18n(<SwCouponPage />, { resources: { swCoupon: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<SwCouponPage />, { resources: { swCoupon: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });
});
