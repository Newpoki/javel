import { Card, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link GroceryListCard}. */
export function GroceryListCardSkeleton() {
  return (
    <Card className="flex-row items-start gap-2 pr-(--card-spacing)">
      <CardHeader className="flex-1 gap-2">
        <Skeleton className="h-5 w-40" />
        <div className="flex h-4 items-center gap-3">
          <Skeleton className="h-1.5 flex-1" />
          <Skeleton className="ml-auto h-3.5 w-10" />
        </div>
      </CardHeader>
      <Skeleton className="-my-1.5 size-8 shrink-0 rounded-md" />
    </Card>
  );
}
