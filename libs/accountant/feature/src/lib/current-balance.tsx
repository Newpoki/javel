import { balanceOn, type AccountDetail } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { BalanceAmount } from './balance-amount.tsx';

/** What an account holds today, whatever the filters. */
export function CurrentBalance({ account, today }: { account: AccountDetail; today: string }) {
  const { t } = useTranslation('accountant');

  return (
    <dl>
      <dt className="text-sm text-muted-foreground">{t('account.balance')}</dt>
      <dd className="text-4xl font-semibold">
        <BalanceAmount cents={balanceOn(account, today)} />
      </dd>
    </dl>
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
