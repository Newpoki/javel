import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Look of the card of the balance, shared with its placeholder. */
export const BALANCE_CARD_CLASS = 'w-fit max-w-full gap-1 rounded-2xl px-5 py-3 shadow-sm';

/** Placeholder of {@link CurrentBalance}. */
export function CurrentBalanceSkeleton() {
  return (
    <Card className={BALANCE_CARD_CLASS}>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-40" />
    </Card>
  );
}
