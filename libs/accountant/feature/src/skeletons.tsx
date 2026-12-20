import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { AccountCardSkeleton } from './lib/account-card.tsx';
import { BalanceSummarySkeleton } from './lib/balance-summary.tsx';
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
      <div className="flex items-start gap-3">
        <Skeleton className="my-2 size-5" />
        <div className="flex flex-col gap-1">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-36" />
        </div>
      </div>
      <BalanceSummarySkeleton />
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-56" />
            <Skeleton className="h-7 w-full max-w-md" />
          </div>
          <Skeleton className="h-60 w-full" />
        </CardContent>
      </Card>
      <TransactionListSkeleton />
    </div>
  );
}
