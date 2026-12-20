import { useAccounts } from '@javel/accountant-data';
import type { Period, TransactionKind } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@javel/shared-ui/components/dropdown-menu';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { TransactionForm, type SavedTransaction } from './transaction-form.tsx';
import { TransactionIcon } from './transaction-icon.tsx';
import { TransferForm } from './transfer-form.tsx';
import { useToday } from './use-today.ts';

export type AddTransactionMenuProps = {
  accountId: string;
  period: Period;
  /** Whether what is added starts out repeating every month. */
  repeats?: boolean;
  /** Called with what was added to the account, once it is saved. */
  onAdded: (added: SavedTransaction) => void;
};

/** Floating button unfolding, above it, a smaller one for a transfer, an income and an expense. */
export function AddTransactionMenu({
  accountId,
  period,
  repeats = false,
  onAdded,
}: AddTransactionMenuProps) {
  const { t } = useTranslation('accountant');
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<TransactionKind | 'TRANSFER'>('EXPENSE');
  const accounts = useAccounts(useToday());
  // The expense, added most often, is the closest to the thumb.
  const options = [
    { optionKind: 'TRANSFER', label: t('transactions.addTransfer') },
    { optionKind: 'INCOME', label: t('transactions.addIncome') },
    { optionKind: 'EXPENSE', label: t('transactions.addExpense') },
  ] as const;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <FloatingActionButton
            aria-label={t(repeats ? 'recurrences.add' : 'transactions.add')}
            className="[&_svg]:transition-transform data-[state=open]:[&_svg]:rotate-45"
          >
            <PlusIcon aria-hidden />
          </FloatingActionButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="end"
          sideOffset={12}
          // Only the options float, without the panel of a menu. They are centred on the button.
          className="flex w-auto flex-col items-end gap-3 overflow-visible bg-transparent p-0 pr-1 shadow-none ring-0"
        >
          {options.map(({ optionKind, label }) => (
            <DropdownMenuItem
              key={optionKind}
              className="group cursor-pointer gap-3 rounded-full p-0 focus:bg-transparent"
              onSelect={() => {
                setKind(optionKind);
                setAdding(true);
              }}
            >
              <span className="rounded-full bg-popover px-3 py-1.5 text-sm font-medium text-popover-foreground shadow-md ring-1 ring-foreground/10">
                {label}
              </span>
              <TransactionIcon
                kind={optionKind}
                className="size-10 shadow-lg ring-ring/50 group-focus:ring-3 [&_svg]:size-5"
              />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Sheet open={adding} onOpenChange={setAdding}>
        {kind === 'TRANSFER' ? (
          <TransferForm
            accountId={accountId}
            accounts={accounts}
            period={period}
            repeats={repeats}
            onDone={(added) => {
              setAdding(false);
              if (added !== null) {
                onAdded(added);
              }
            }}
          />
        ) : (
          <TransactionForm
            accountId={accountId}
            kind={kind}
            period={period}
            repeats={repeats}
            onDone={(saved) => {
              setAdding(false);
              if (saved !== undefined) {
                onAdded(saved);
              }
            }}
          />
        )}
      </Sheet>
    </>
  );
}
