import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { AccountCardSkeleton } from './lib/account-card.tsx';
import { AccountHolderSkeleton } from './lib/account-holder.tsx';
import { CurrentBalanceSkeleton } from './lib/current-balance.tsx';
import { TransactionListSkeleton } from './lib/transaction-list.tsx';

const CARDS = ['first', 'second', 'third'] as const;

/** Placeholder of {@link AccountsPage} while it loads. */
export function AccountsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <Skeleton className="h-8 w-32" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {CARDS.map((card) => (
          <AccountCardSkeleton key={card} />
        ))}
      </div>
    </div>
  );
}

/** Placeholder of {@link AccountPage} while it loads. */
export function AccountPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <div className="flex flex-col gap-1">
        <Skeleton className="my-2.5 size-5" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-48" />
          <AccountHolderSkeleton />
        </div>
      </div>
      <CurrentBalanceSkeleton />
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-10 sm:w-40" />
          <Skeleton className="h-16 w-full max-w-md sm:h-7" />
        </div>
        <Skeleton className="h-10 md:w-72" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-60 w-full" />
        </CardContent>
      </Card>
      <TransactionListSkeleton />
    </div>
  );
}
