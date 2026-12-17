import { Card, CardContent, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of the settings page while it loads. */
export function SettingsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-40" />
      <Card>
        <CardHeader className="gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex max-w-sm flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-8 w-full" />
          </div>
          <Skeleton className="h-5 w-40" />
        </CardContent>
      </Card>
    </div>
  );
}
