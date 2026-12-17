import { Card, CardHeader } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { HUB_APPS } from './lib/apps-page.tsx';

/** Placeholder of {@link AppsPage} while it loads. */
export function AppsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-80 max-w-full" />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HUB_APPS.map((id) => (
          <li key={id} aria-hidden>
            <Card>
              <CardHeader className="grid-cols-[auto_1fr] gap-x-3">
                <Skeleton className="row-span-2 size-8" />
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-full" />
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
