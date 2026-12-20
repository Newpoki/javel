import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { AccountCardSkeleton } from './lib/account-card.tsx';
import { CurrentBalanceSkeleton } from './lib/current-balance.tsx';
import { PeriodTotalsSkeleton } from './lib/period-totals.tsx';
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

/** Placeholder of {@link TagsPage} while it loads. */
export function TagsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <Skeleton className="h-8 w-24" />
      <Card className="gap-0 divide-y py-0">
        {CARDS.map((card) => (
          <div key={card} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <div className="flex-1">
              <Skeleton className="h-6 w-20" />
            </div>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="size-5" />
          </div>
        ))}
      </Card>
    </div>
  );
}

/** Placeholder of {@link AccountPage} while it loads. */
export function AccountPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <div className="flex items-start gap-3">
        <Skeleton className="my-2 size-5" />
        <Skeleton className="h-8 w-48" />
      </div>
      <CurrentBalanceSkeleton />
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-10 sm:w-40" />
          <Skeleton className="h-16 w-full max-w-md sm:h-7" />
        </div>
        <Skeleton className="h-10 md:w-72" />
      </div>
      <PeriodTotalsSkeleton />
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

/** Placeholder of {@link RecurrencesPage} while it loads. */
export function RecurrencesPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <div className="flex items-start gap-3">
        <Skeleton className="my-2 size-5" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {CARDS.slice(0, 2).map((total) => (
          <Card key={total} className="gap-2 px-4 py-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-28" />
          </Card>
        ))}
      </div>
      <Card className="gap-0 divide-y py-0">
        {CARDS.map((card) => (
          <div key={card} className="flex min-h-16 items-center gap-3 py-2 pr-2 pl-4">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-5 w-16" />
            <Skeleton className="size-5" />
          </div>
        ))}
      </Card>
    </div>
  );
}
