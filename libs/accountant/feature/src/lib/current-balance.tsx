import {
  accountBalance,
  formatCents,
  type AccountBalance,
  type AccountDetail,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card } from '@javel/shared-ui/components/card';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { CircleQuestionMarkIcon } from 'lucide-react';

import { BalanceAmount } from './balance-amount.tsx';

const CARD_CLASS = 'w-fit max-w-full gap-1 rounded-2xl px-5 py-3 shadow-sm';

/**
 * What an account holds at the end of the month, whatever the filters: what is to come by then is
 * already spoken for. Beside it, when anything is to come, what it holds today.
 */
export function CurrentBalance({ account, today }: { account: AccountDetail; today: string }) {
  const { t } = useTranslation('accountant');
  const balance = accountBalance(account, today);

  return (
    <Card className={CARD_CLASS}>
      <dl>
        <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {t('account.balance')}
          {(balance.upcomingIncomes > 0 || balance.upcomingExpenses > 0) && (
            <BalanceHelp {...balance} />
          )}
        </dt>
        <dd className="text-4xl font-semibold">
          <BalanceAmount cents={balance.balance} rolling />
        </dd>
      </dl>
    </Card>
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
    <Card className={CARD_CLASS}>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-40" />
    </Card>
  );
}
