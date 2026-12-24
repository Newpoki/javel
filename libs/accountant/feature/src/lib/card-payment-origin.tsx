import type { Transaction } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { SmartphoneNfcIcon } from 'lucide-react';

import { BankCard } from './bank-card.tsx';
import { useCardName } from './card-skins.ts';

export type CardPaymentOriginProps = { cardPayment: NonNullable<Transaction['cardPayment']> };

/** Tells that a phone added a transaction, and from which card when it is one of the user. */
export function CardPaymentOrigin({ cardPayment: { card } }: CardPaymentOriginProps) {
  const { t } = useTranslation('accountant');
  const nameOf = useCardName();

  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {card === null ? (
        <SmartphoneNfcIcon className="size-3.5 shrink-0" aria-hidden />
      ) : (
        <span className="w-7 shrink-0" aria-hidden>
          <BankCard skin={card.skin} holderName="" lastDigits={card.lastDigits} />
        </span>
      )}
      <span className="min-w-0 break-words">
        {card === null
          ? t('cardPayment.someCard')
          : t('cardPayment.card', { name: nameOf(card.skin), digits: card.lastDigits })}
      </span>
    </span>
  );
}
