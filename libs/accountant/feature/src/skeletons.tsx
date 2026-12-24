import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Timeline, TimelineItem } from '@javel/shared-ui/components/timeline';

import { AccountCardSkeleton } from './lib/account-card-skeleton.tsx';
import { AccountDashboardSkeleton } from './lib/account-dashboard-skeleton.tsx';
import { CurrentBalanceSkeleton } from './lib/current-balance-skeleton.tsx';
import { HistoryDaySkeleton } from './lib/history-day-skeleton.tsx';

const CARDS = ['first', 'second', 'third'] as const;
const ACCOUNT_PAGES = ['overview', 'recurrences', 'tags', 'cards', 'history'] as const;

/**
 * Placeholder of {@link AccountHeader}, which it does not share a file with: placeholders load with
 * the application, and the options of an account would come along.
 */
function AccountHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-10 items-center gap-3">
        <Skeleton className="size-5" />
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="flex h-11 items-center gap-6 border-b px-3">
        {ACCOUNT_PAGES.map((page) => (
          <Skeleton key={page} className="h-4 w-14" />
        ))}
      </div>
    </div>
  );
}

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
      <AccountHeaderSkeleton />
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

/** Placeholder of {@link CardsPage} while it loads. */
export function CardsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <AccountHeaderSkeleton />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {CARDS.slice(0, 2).map((card) => (
          <div key={card} className="flex flex-col gap-2">
            <Skeleton className="aspect-[85.6/54] w-full rounded-2xl" />
            <Skeleton className="h-5 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Placeholder of {@link AccountPage} while it loads. */
export function AccountPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <AccountHeaderSkeleton />
      <CurrentBalanceSkeleton />
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-10 sm:w-40" />
          <Skeleton className="h-16 w-full max-w-md sm:h-7" />
        </div>
        <Skeleton className="h-10 md:w-72" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full rounded-lg sm:w-80" />
        <AccountDashboardSkeleton />
      </div>
    </div>
  );
}

/** Placeholder of {@link RecurrencesPage} while it loads. */
export function RecurrencesPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <AccountHeaderSkeleton />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

/** Placeholder of {@link HistoryPage} while it loads. */
export function HistoryPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <AccountHeaderSkeleton />
      <Timeline>
        {CARDS.map((card) => (
          <TimelineItem key={card} dotClassName="top-1.5">
            <HistoryDaySkeleton />
          </TimelineItem>
        ))}
      </Timeline>
    </div>
  );
}
