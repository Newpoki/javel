import type { Period, TransactionKind } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { ArrowDownLeftIcon, ArrowUpRightIcon } from 'lucide-react';
import { useState } from 'react';

import { TransactionForm } from './transaction-form.tsx';

/** Buttons adding money going out or coming in, always in view at the bottom of the screen. */
export function AddTransactionBar({ accountId, period }: { accountId: string; period: Period }) {
  const { t } = useTranslation('accountant');
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<TransactionKind>('EXPENSE');

  const add = (chosen: TransactionKind) => () => {
    setKind(chosen);
    setOpen(true);
  };

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 standalone:bottom-[max(1.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-5xl justify-center gap-2 px-4 *:pointer-events-auto *:h-12 *:rounded-full *:px-4 *:text-base *:shadow-lg md:justify-end md:px-6">
          <Button size="lg" onClick={add('EXPENSE')}>
            <ArrowUpRightIcon aria-hidden />
            {t('transactions.addExpense')}
          </Button>
          <Button size="lg" onClick={add('INCOME')}>
            <ArrowDownLeftIcon aria-hidden />
            {t('transactions.addIncome')}
          </Button>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <TransactionForm
          accountId={accountId}
          kind={kind}
          period={period}
          onDone={() => {
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}
