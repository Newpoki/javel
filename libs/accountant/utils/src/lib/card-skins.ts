import { z } from 'zod';

/**
 * What a card can look like. The web application draws each one; adding a skin takes its id here
 * and its look there.
 */
export const cardSkinSchema = z.enum([
  'caisse-epargne-classic',
  'caisse-epargne-premier',
  'caisse-epargne-platinum',
  'lcl-classic',
  'lcl-premier',
  'credit-agricole',
  'bnp-paribas',
  'societe-generale',
  'boursorama',
  'revolut',
  'black',
  'blue',
  'gradient',
]);
export type CardSkin = z.infer<typeof cardSkinSchema>;
export const CARD_SKINS = cardSkinSchema.options;

/** The skin of a card whose own one is no longer offered. */
export const DEFAULT_CARD_SKIN: CardSkin = 'black';

/** The skin a card shows, whatever was saved. */
export function knownCardSkin(skin: string): CardSkin {
  return cardSkinSchema.catch(DEFAULT_CARD_SKIN).parse(skin);
}
