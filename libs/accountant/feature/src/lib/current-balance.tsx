import {
  accountBalance,
  formatCents,
  type AccountBalance,
  type AccountDetail,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { CircleQuestionMarkIcon } from 'lucide-react';

import { BalanceAmount } from './balance-amount.tsx';

/**
 * What an account holds at the end of the month, whatever the filters: what is to come by then is
 * already spoken for. Beside it, when anything is to come, what it holds today.
 */
export function CurrentBalance({ account, today }: { account: AccountDetail; today: string }) {
  const { t } = useTranslation('accountant');
  const balance = accountBalance(account, today);

  return (
    <dl>
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {t('account.balance')}
        {(balance.upcomingIncomes > 0 || balance.upcomingExpenses > 0) && (
          <BalanceHelp {...balance} />
        )}
      </dt>
      <dd className="text-4xl font-semibold">
        <BalanceAmount cents={balance.balance} />
      </dd>
    </dl>
  );
}

/**
 * What the balance holds today, and what is still to come this month. A popover rather than a
 * tooltip, which touch screens cannot open.
 */
function BalanceHelp({
  today,
  upcomingIncomes,
  upcomingExpenses,
}: Omit<AccountBalance, 'balance'>) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const signed = (cents: number) => formatCents(cents, locale, { signDisplay: 'exceptZero' });
  const parts = [
    { key: 'today', amount: formatCents(today, locale) },
    { key: 'upcomingIncomes', amount: signed(upcomingIncomes) },
    { key: 'upcomingExpenses', amount: signed(-upcomingExpenses) },
  ] as const;

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={t('account.balanceHelp.open')}
        // Larger to the finger than to the eye.
        className="relative shrink-0 rounded-full outline-none after:absolute after:-inset-3 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <CircleQuestionMarkIcon className="size-4" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        aria-label={t('account.balanceHelp.open')}
        className="flex w-72 flex-col gap-3 text-sm"
      >
        <p>{t('account.balanceHelp.description')}</p>
        <dl className="flex flex-col gap-1 border-t pt-3">
          {parts.map(({ key, amount }) => (
            <div key={key} className="flex justify-between gap-3">
              <dt>{t(`account.balanceHelp.${key}`)}</dt>
              <dd className="font-medium tabular-nums">{amount}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

/** Placeholder of {@link CurrentBalance}. */
export function CurrentBalanceSkeleton() {
  return (
    <div>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="mt-1 h-9 w-40" />
    </div>
  );
}
