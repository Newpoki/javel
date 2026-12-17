import type { GroceryListSummary } from '@javel/groceries-utils';
import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** A grocery list in the lists page, opening the list. */
export function GroceryListCard({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');

  return (
    <Link
      to="/groceries/$groceryListId"
      params={{ groceryListId: list.id }}
      className="block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Card className="transition-colors hover:bg-muted/50">
        <CardHeader>
          <CardTitle>
            <h2 className="truncate">{list.name}</h2>
          </CardTitle>
          <CardDescription>{t('lists.productCount', { count: list.productCount })}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}

/** Placeholder of {@link GroceryListCard}. */
export function GroceryListCardSkeleton() {
  return (
    <Card>
      <CardHeader className="gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-20" />
      </CardHeader>
    </Card>
  );
}
