import { CARD_DIGITS, type Card } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { cn } from '@javel/shared-utils';
import { NfcIcon } from 'lucide-react';

import { lookOf, useCardName } from './card-skins.ts';

/** Never known, but part of what a card looks like. */
const HIDDEN_NUMBER = 'XXXX XXXX XXXX X';
const HIDDEN_EXPIRY = 'XX / XX';

export type BankCardProps = Pick<Card, 'skin' | 'holderName' | 'lastDigits'> & {
  className?: string;
};

/**
 * A payment card as it looks in a wallet, with the only digits that are known. It is as wide as
 * its container, and everything on it follows, down to a thumbnail.
 */
export function BankCard({ skin, holderName, lastDigits, className }: BankCardProps) {
  const { t } = useTranslation('accountant');
  const nameOf = useCardName();
  const { bank, tier, network, ink, background } = lookOf(skin);

  return (
    <div
      role="img"
      aria-label={t('cards.card', { name: nameOf(skin), digits: lastDigits })}
      className={cn('@container w-full', className)}
    >
      <div
        className="relative flex aspect-[85.6/54] flex-col justify-between overflow-hidden rounded-[4cqw] p-[6cqw] shadow-md ring-1 ring-black/10 ring-inset dark:ring-white/15"
        style={{ background, color: ink }}
      >
        <div className="flex items-start justify-between gap-[3cqw]">
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[6cqw] font-semibold">{bank}</p>
            <p className="text-[4cqw] tracking-wide opacity-85">{tier}</p>
          </div>
          <NfcIcon className="size-[8cqw] shrink-0" />
        </div>
        <div className="flex flex-col gap-[3.5cqw]">
          <CardChip />
          <p className="font-mono text-[6.6cqw] leading-none whitespace-nowrap tabular-nums">
            {HIDDEN_NUMBER}
            {lastDigits.padStart(CARD_DIGITS, 'X')}
          </p>
        </div>
        <div className="flex items-end justify-between gap-[3cqw]">
          <div className="min-w-0 leading-tight">
            <p className="font-mono text-[3.8cqw]">{HIDDEN_EXPIRY}</p>
            <p className="truncate text-[4.6cqw] tracking-wide uppercase">{holderName}</p>
          </div>
          <p className="shrink-0 text-[6cqw] leading-none font-bold italic">{network}</p>
        </div>
      </div>
    </div>
  );
}

/** The contacts of the chip. */
function CardChip() {
  return (
    <svg viewBox="0 0 40 30" className="w-[12cqw]" aria-hidden>
      {/* Outlined, for golden cards. */}
      <rect
        x="0.6"
        y="0.6"
        width="38.8"
        height="28.8"
        rx="5"
        fill="#ecd9a3"
        stroke="#8a6d2b"
        strokeWidth="1.2"
      />
      <path
        d="M0 10h13v10H0M40 10H27v10h13M13 0v30M27 0v30"
        fill="none"
        stroke="#8a6d2b"
        strokeWidth="1.2"
      />
    </svg>
  );
}
