import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of a page whose own placeholder is not known yet: a title above a card. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
