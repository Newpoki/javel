import { useNow } from '@javel/shared-ui/hooks/use-now';
import { localDay } from '@javel/shared-utils/days';

/** The current day where the user is, following midnight while a page stays open. */
export function useToday(): string {
  return localDay(useNow());
}
