import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link AccountCard}. */
export function AccountCardSkeleton() {
  return (
    <Card className="min-h-18 flex-row items-center gap-4 px-4 py-3">
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-5 w-20" />
    </Card>
  );
}
