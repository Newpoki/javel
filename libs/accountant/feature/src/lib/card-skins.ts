import { CARD_SKINS, knownCardSkin, type CardSkin } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';

import { guilloche } from './guilloche.ts';

/** What a card looks like, drawn from the colours of its bank rather than copied from its card. */
export type CardLook = {
  /** The name of the bank and of its card, as they are written in every language; none for others. */
  bank: string | null;
  tier: string | null;
  network: string | null;
  /** The colour of the texts. */
  ink: string;
  /** Layers of CSS backgrounds, the first one above. */
  background: string;
  /**
   * The colour of the square before the name of the bank, for the cards that have one: they write
   * the name in capitals, their tier below the network, and the contactless sign by the chip.
   */
  emblem?: string;
  /** Whether its right edge has a notch, to tell by touch which way it goes. */
  isNotched?: boolean;
};

/** A sheen across the card, over its own colours. */
const SHEEN =
  'linear-gradient(115deg, transparent 30%, rgb(255 255 255 / 0.14) 45%, transparent 60%)';
/** The fine lines of brushed metal. */
const BRUSHED =
  'repeating-linear-gradient(100deg, rgb(255 255 255 / 0.05) 0 1px, transparent 1px 4px)';

const CAISSE_EPARGNE = 'Caisse d’Épargne';
const LCL = 'LCL';
const VISA = 'VISA';
const MASTERCARD = 'mastercard';
const WHITE = '#ffffff';

export const cardLooks: Record<CardSkin, CardLook> = {
  'caisse-epargne-classic': {
    bank: CAISSE_EPARGNE,
    tier: 'Classic',
    network: VISA,
    ink: WHITE,
    background: `radial-gradient(circle at 88% 110%, #8f0a16 0 34%, transparent 34.5%), ${SHEEN}, linear-gradient(135deg, #d9101f, #b30c1a)`,
  },
  'caisse-epargne-premier': {
    bank: CAISSE_EPARGNE,
    tier: 'Premier',
    network: VISA,
    ink: '#2b2110',
    background: `radial-gradient(circle at 88% 110%, rgb(255 255 255 / 0.28) 0 34%, transparent 34.5%), ${SHEEN}, linear-gradient(135deg, #e2c98d, #b8954a)`,
  },
  'caisse-epargne-platinum': {
    bank: CAISSE_EPARGNE,
    tier: 'Platinum',
    network: VISA,
    ink: WHITE,
    background: guilloche('#7f8185', '#b4b6b9'),
    emblem: '#a5281f',
    isNotched: true,
  },
  'lcl-classic': {
    bank: LCL,
    tier: 'Classic',
    network: VISA,
    ink: WHITE,
    background: `linear-gradient(155deg, transparent 72%, #ffd200 72.3% 78%, transparent 78.3%), ${SHEEN}, linear-gradient(135deg, #1f3fae, #14256e)`,
  },
  'lcl-premier': {
    bank: LCL,
    tier: 'Premier',
    network: VISA,
    ink: WHITE,
    background: `linear-gradient(155deg, transparent 72%, #c9a75a 72.3% 78%, transparent 78.3%), ${BRUSHED}, ${SHEEN}, linear-gradient(135deg, #1d2747, #0b1022)`,
  },
  'credit-agricole': {
    bank: 'Crédit Agricole',
    tier: null,
    network: MASTERCARD,
    ink: WHITE,
    background: `radial-gradient(ellipse at 100% 0%, #6fc04a 0 38%, transparent 38.5%), ${SHEEN}, linear-gradient(135deg, #00707a, #00524f)`,
  },
  'bnp-paribas': {
    bank: 'BNP Paribas',
    tier: null,
    network: VISA,
    ink: WHITE,
    background: `radial-gradient(circle at 105% 10%, rgb(255 255 255 / 0.14) 0 30%, transparent 30.5%), radial-gradient(circle at 90% 60%, rgb(255 255 255 / 0.1) 0 26%, transparent 26.5%), linear-gradient(135deg, #00835a, #005a3f)`,
  },
  'societe-generale': {
    bank: 'Société Générale',
    tier: null,
    network: VISA,
    ink: WHITE,
    background: `linear-gradient(180deg, transparent 49%, rgb(255 255 255 / 0.55) 49.2% 50.2%, transparent 50.4%), linear-gradient(180deg, #b5101f 0 50%, #1a1a1a 50%)`,
  },
  boursorama: {
    bank: 'Boursorama',
    tier: null,
    network: VISA,
    ink: WHITE,
    background: `radial-gradient(circle at 100% 100%, #d4005d 0 30%, transparent 30.5%), ${SHEEN}, linear-gradient(135deg, #23262d, #0e1014)`,
  },
  revolut: {
    bank: 'Revolut',
    tier: null,
    network: MASTERCARD,
    ink: WHITE,
    background: `${SHEEN}, linear-gradient(135deg, #3a5bd9, #6d3fc4 50%, #b0308f)`,
  },
  black: {
    bank: null,
    tier: null,
    network: null,
    ink: WHITE,
    background: `${BRUSHED}, ${SHEEN}, linear-gradient(135deg, #3a3a3d, #131315)`,
  },
  blue: {
    bank: null,
    tier: null,
    network: null,
    ink: WHITE,
    background: `${SHEEN}, linear-gradient(135deg, #2563c9, #173a86)`,
  },
  gradient: {
    bank: null,
    tier: null,
    network: null,
    ink: WHITE,
    background: `${SHEEN}, linear-gradient(135deg, #c2410c, #be185d 50%, #6d28d9)`,
  },
};

/** The look of a card, whatever was saved: that of the default skin once its own one is gone. */
export const lookOf = (skin: string): CardLook => cardLooks[knownCardSkin(skin)];

/** The skins of each bank, then those of none, in the order they are offered. */
export const cardSkinGroups: { bank: string | null; skins: CardSkin[] }[] = [
  ...new Set(CARD_SKINS.map((skin) => cardLooks[skin].bank)),
].map((bank) => ({ bank, skins: CARD_SKINS.filter((skin) => cardLooks[skin].bank === bank) }));

/** Gives the name of a skin: its bank and its tier, or its colour in the language of the user. */
export function useCardName(): (skin: string) => string {
  const { t } = useTranslation('accountant');

  return (skin) => {
    const known = knownCardSkin(skin);
    const { bank, tier } = cardLooks[known];
    if (bank !== null) {
      return tier === null ? bank : `${bank} ${tier}`;
    }
    return t(`cardSkins.${known === 'blue' || known === 'gradient' ? known : 'black'}`);
  };
}
