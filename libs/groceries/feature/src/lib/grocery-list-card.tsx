import type { GroceryListSummary } from '@javel/groceries-utils';
import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { DeleteGroceryListDialog } from './delete-grocery-list-dialog.tsx';

/** A grocery list in the lists page, opening the list, with a button deleting it. */
export function GroceryListCard({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');
  const [deleting, setDeleting] = useState(false);

  return (
    <Card className="relative flex-row items-center gap-2 pr-(--card-spacing) transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      {/* The link covers the whole card; the delete button sits above it. */}
      <Link
        to="/groceries/$groceryListId"
        params={{ groceryListId: list.id }}
        className="min-w-0 flex-1 outline-none after:absolute after:inset-0"
      >
        <CardHeader>
          <CardTitle>
            <h2 className="truncate">{list.name}</h2>
          </CardTitle>
          <CardDescription>{t('lists.productCount', { count: list.productCount })}</CardDescription>
        </CardHeader>
      </Link>
      <Button
        variant="ghost"
        size="icon"
        className="relative z-10 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
        aria-label={t('delete.open', { name: list.name })}
        onClick={() => {
          setDeleting(true);
        }}
      >
        <Trash2Icon aria-hidden />
      </Button>
      <DeleteGroceryListDialog list={list} open={deleting} onOpenChange={setDeleting} />
    </Card>
  );
}

/** Placeholder of {@link GroceryListCard}. */
export function GroceryListCardSkeleton() {
  return (
    <Card className="flex-row items-center gap-2 pr-(--card-spacing)">
      <CardHeader className="flex-1 gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-20" />
      </CardHeader>
      <Skeleton className="size-8 shrink-0 rounded-md" />
    </Card>
  );
}
