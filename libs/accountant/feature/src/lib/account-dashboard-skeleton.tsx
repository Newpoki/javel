import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

const TOTALS = ['expenses', 'incomes'] as const;

/** Placeholder of {@link PeriodTotals}. */
function PeriodTotalsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {TOTALS.map((total) => (
        <Card key={total} className="gap-1 p-3 sm:p-4">
          <Skeleton className="h-6 w-28 max-w-full" />
          <Skeleton className="h-7 w-24 sm:h-8" />
        </Card>
      ))}
    </div>
  );
}

/** Placeholder of {@link RingChart}. */
function RingChartSkeleton() {
  return (
    <div className="@container w-full">
      <div className="flex flex-col items-center gap-6 @sm:flex-row @sm:justify-center @lg:gap-10">
        <Skeleton className="size-48 shrink-0 rounded-full @sm:size-40 @lg:size-48" />
        <div className="flex w-full max-w-xs flex-col gap-3 @sm:flex-1">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
        </div>
      </div>
    </div>
  );
}

/** Placeholder of {@link ChartCard}. */
function ChartCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-60 w-full" />
      </CardContent>
    </Card>
  );
}

/** Placeholder of a card with a ring. */
function RingCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <RingChartSkeleton />
      </CardContent>
    </Card>
  );
}

/** Placeholder of {@link AccountDashboard}. */
export function AccountDashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <PeriodTotalsSkeleton />
      <ChartCardSkeleton />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RingCardSkeleton />
        <RingCardSkeleton />
        <RingCardSkeleton />
        <RingCardSkeleton />
      </div>
    </div>
  );
}
