import { Skeleton } from '@javel/shared-ui/components/skeleton';

const SECTIONS = [1, 2];

/** Placeholder of {@link AboutPage} while it loads. */
export function AboutPageSkeleton() {
  return (
    <div className="flex flex-col gap-12" aria-busy="true">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-9 w-72 max-w-full md:h-12 md:w-112" />
        <Skeleton className="h-14 w-full max-w-2xl" />
        <Skeleton className="aspect-video w-full rounded-xl" />
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10">
        {SECTIONS.map((section) => (
          <div key={section} className="flex flex-col gap-3">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-24 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
