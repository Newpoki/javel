import { Card, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link GroceriesPage} while it loads. */
export function GroceriesPageSkeleton() {
  return (
    <Card aria-busy="true">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
    </Card>
  );
}
