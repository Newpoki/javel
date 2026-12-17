import { Card, CardContent } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link ExperiencesPage} while it loads. */
export function ExperiencesPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Card>
        <CardContent>
          <Skeleton className="h-5 w-40" />
        </CardContent>
      </Card>
    </div>
  );
}
