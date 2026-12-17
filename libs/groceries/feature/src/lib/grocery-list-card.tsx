import type { GroceryListSummary } from '@javel/groceries-utils';
import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@javel/shared-ui/components/drawer';
import { Separator } from '@javel/shared-ui/components/separator';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { DeleteGroceryListDialog } from './delete-grocery-list-dialog.tsx';
import { RenameGroceryListDrawer } from './rename-grocery-list-drawer.tsx';

/** A grocery list in the lists page, opening the list, with a menu renaming or deleting it. */
export function GroceryListCard({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');

  return (
    <Card className="relative flex-row items-start gap-2 pr-(--card-spacing) transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      {/* The link covers the whole card; the menu button sits above it. */}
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
      <GroceryListCardMenu list={list} />
    </Card>
  );
}

/** Button opening, from the bottom of the screen, the options of a list: rename or delete it. */
function GroceryListCardMenu({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /** Closes the menu, then opens the chosen option. */
  const choose = (option: (open: boolean) => void) => () => {
    setOpen(false);
    option(true);
  };

  return (
    <>
      {/* Centred on the first line of the title. */}
      <Button
        variant="ghost"
        size="icon"
        className="relative z-10 -my-1.5 shrink-0"
        aria-label={t('lists.menu.open', { name: list.name })}
        onClick={() => {
          setOpen(true);
        }}
      >
        <EllipsisVerticalIcon aria-hidden />
      </Button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <div className="mx-auto flex w-full max-w-md flex-col pb-[env(safe-area-inset-bottom)]">
            <DrawerHeader className="sr-only">
              <DrawerTitle>{t('lists.menu.title', { name: list.name })}</DrawerTitle>
              <DrawerDescription>{t('lists.menu.description')}</DrawerDescription>
            </DrawerHeader>
            <section className="p-2">
              <Button
                variant="ghost"
                size="lg"
                className="w-full justify-start"
                onClick={choose(setRenaming)}
              >
                <PencilIcon aria-hidden />
                {t('lists.menu.rename')}
              </Button>
            </section>
            <Separator />
            <section className="p-2">
              <Button
                variant="ghost"
                size="lg"
                className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                onClick={choose(setDeleting)}
              >
                <Trash2Icon aria-hidden />
                {t('lists.menu.delete')}
              </Button>
            </section>
          </div>
        </DrawerContent>
      </Drawer>

      <RenameGroceryListDrawer list={list} open={renaming} onOpenChange={setRenaming} />
      <DeleteGroceryListDialog list={list} open={deleting} onOpenChange={setDeleting} />
    </>
  );
}

/** Placeholder of {@link GroceryListCard}. */
export function GroceryListCardSkeleton() {
  return (
    <Card className="flex-row items-start gap-2 pr-(--card-spacing)">
      <CardHeader className="flex-1 gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-20" />
      </CardHeader>
      <Skeleton className="-my-1.5 size-8 shrink-0 rounded-md" />
    </Card>
  );
}
