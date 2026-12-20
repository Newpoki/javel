import { Link } from '@javel/accountant-router';
import type { AccountSummary } from '@javel/accountant-utils';
import { Card, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { AccountHolder, AccountHolderSkeleton } from './account-holder.tsx';
import { BalanceAmount } from './balance-amount.tsx';

/** An account in the list, leading to its page. */
export function AccountCard({ account }: { account: AccountSummary }) {
  return (
    <Card className="relative min-h-18 flex-row items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <CardTitle>
          <h2 className="truncate">
            <Link
              to="/accounts/$accountId"
              params={{ accountId: account.id }}
              className="outline-none after:absolute after:inset-0"
            >
              {account.name}
            </Link>
          </h2>
        </CardTitle>
        <AccountHolder holder={account.holder} />
      </div>
      <BalanceAmount cents={account.balance} className="shrink-0 text-base font-semibold" />
    </Card>
  );
}

/** Placeholder of {@link AccountCard}. */
export function AccountCardSkeleton() {
  return (
    <Card className="min-h-18 flex-row items-center gap-4 px-4 py-3">
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-32" />
        <AccountHolderSkeleton />
      </div>
      <Skeleton className="h-5 w-20" />
    </Card>
  );
}
