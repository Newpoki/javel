import {
  useGroceryListEvents,
  useGroceryLists,
  useReorderGroceryLists,
} from '@javel/groceries-data';
import { Link } from '@javel/groceries-router';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { InstallDrawer } from '@javel/shared-ui/components/install-drawer';
import { ReorderableList, SaveOrderButton } from '@javel/shared-ui/components/reorderable-list';
import { useOnVisible } from '@javel/shared-ui/hooks/use-on-visible';
import { useReordering } from '@javel/shared-ui/hooks/use-reordering';
import { PlusIcon, ShoppingBasketIcon } from 'lucide-react';

import { GroceryListCardSkeleton } from './grocery-list-card-skeleton.tsx';
import { GroceryListCard } from './grocery-list-card.tsx';

/** Placeholders shown at the end of the lists while the next page loads. */
const NEXT_PAGE_PLACEHOLDERS = ['first', 'second'] as const;

/**
 * The grocery lists the user can access, newest first until they reorder them, loaded as the user
 * scrolls.
 */
export function GroceryListsPage() {
  const { t } = useTranslation('groceries');
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useGroceryLists();
  const lists = data.pages.flatMap((page) => page.items);
  // The counts of the shared lists follow what others check.
  useGroceryListEvents(lists.some((list) => list.shared));
  const { mutateAsync: reorderLists } = useReorderGroceryLists();
  const reordering = useReordering({ enabled: lists.length > 0, onSave: reorderLists });
  const endOfList = useOnVisible(
    () => {
      void fetchNextPage();
    },
    { enabled: hasNextPage && !isFetchingNextPage },
  );

  return (
    <div className="flex flex-col gap-6 pb-24">
      <h1 className="text-2xl font-semibold">{t('lists.title')}</h1>

      {lists.length === 0 ? (
        <Card className="items-center text-center">
          <ShoppingBasketIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('lists.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('lists.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ReorderableList
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          items={lists}
          reordering={reordering}
          renderItem={(list, active) => <GroceryListCard list={list} reordering={active} />}
        >
          {isFetchingNextPage &&
            NEXT_PAGE_PLACEHOLDERS.map((key) => (
              <li key={key} aria-hidden>
                <GroceryListCardSkeleton />
              </li>
            ))}
        </ReorderableList>
      )}
      <div ref={endOfList} aria-hidden />

      <InstallDrawer app="groceries" name={t('appName')} />
      {reordering.order !== undefined ? (
        <SaveOrderButton reordering={reordering} />
      ) : (
        <FloatingActionButton asChild>
          <Link to="/new" aria-label={t('lists.create')}>
            <PlusIcon aria-hidden />
          </Link>
        </FloatingActionButton>
      )}
    </div>
  );
}
