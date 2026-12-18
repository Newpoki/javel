import { useGroceryListOnDemand } from '@javel/groceries-data';
import { Link } from '@javel/groceries-router';
import type { GroceryListSummary } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { DeleteGroceryListDialog } from './delete-grocery-list-dialog.tsx';
import { ListMembers } from './list-members.tsx';
import { ListProgressBar } from './list-progress-bar.tsx';
import { RenameGroceryListDrawer } from './rename-grocery-list-drawer.tsx';
import { ShareListButton } from './share-list-button.tsx';
import { ShareListDrawer } from './share-list-drawer.tsx';

/**
 * A grocery list in the lists page, opening the list: its name, how many of its
 * products are checked, and a menu renaming, sharing or deleting it. Those shared with the
 * user say so instead: only their owner manages them.
 */
export function GroceryListCard({ list }: { list: GroceryListSummary }) {
  const isGuest = list.role === 'guest';

  return (
    <Card className="relative flex-row items-start gap-2 pr-(--card-spacing) transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      {/* The link covers the whole card; the menu button sits above it. */}
      <Link
        to="/$groceryListId"
        params={{ groceryListId: list.id }}
        className="min-w-0 flex-1 outline-none after:absolute after:inset-0"
      >
        {/* An explicit column: an automatic one would grow with a long name, over the menu. */}
        <CardHeader className="grid-cols-1">
          <CardTitle>
            {/* Without a menu, the title takes its place too. */}
            <div className={cn('flex items-center gap-2', isGuest && '-mr-14')}>
              <h2 className="min-w-0 flex-1 truncate">{list.name}</h2>
              {isGuest && <SharedWithYou />}
            </div>
          </CardTitle>
          <ListProgress list={list} />
        </CardHeader>
      </Link>
      {/* As wide as the menu, for the progress bars of every card to be the same size. */}
      {isGuest ? <div className="w-8 shrink-0" /> : <GroceryListCardMenu list={list} />}
    </Card>
  );
}

/**
 * How far the shopping of a list went: a bar of constant width, filled as
 * products get checked, then "checked / total".
 */
function ListProgress({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');

  return (
    <div className="flex items-center gap-3">
      <ListProgressBar className="flex-1" checked={list.checkedCount} total={list.productCount} />
      {/* A fixed width keeps the bars of every card the same size. */}
      <span className="w-14 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {t('lists.progress.value', { checked: list.checkedCount, total: list.productCount })}
      </span>
    </div>
  );
}

function SharedWithYou() {
  const { t } = useTranslation('groceries');

  return (
    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
      {t('lists.sharedWithYou')}
    </span>
  );
}

/**
 * Button opening, from the bottom of the screen, the options of a list: rename, share or
 * delete it, and see who it is shared with.
 */
function GroceryListCardMenu({ list }: { list: GroceryListSummary }) {
  const { t } = useTranslation('groceries');
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  // The lists do not tell who they are shared with.
  const detail = useGroceryListOnDemand(list.id, open && list.shared);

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

      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent dialogClassName="gap-0 p-0 pt-6">
          <div className="mx-auto flex w-full max-w-md flex-col pb-[env(safe-area-inset-bottom)]">
            <ResponsiveDialogHeader className="sr-only">
              <ResponsiveDialogTitle>
                {t('lists.menu.title', { name: list.name })}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                {t('lists.menu.description')}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <section className="flex flex-col p-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="lg"
                  className="flex-1 justify-start"
                  onClick={choose(setRenaming)}
                >
                  <PencilIcon aria-hidden />
                  {t('lists.menu.rename')}
                </Button>
                <ShareListButton onClick={choose(setSharing)} />
              </div>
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
            {detail?.shared === true && (
              <div className="border-t p-4">
                <ListMembers list={detail} />
              </div>
            )}
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <RenameGroceryListDrawer list={list} open={renaming} onOpenChange={setRenaming} />
      <DeleteGroceryListDialog list={list} open={deleting} onOpenChange={setDeleting} />
      <ShareListDrawer list={list} open={sharing} onOpenChange={setSharing} />
    </>
  );
}

/** Placeholder of {@link GroceryListCard}. */
export function GroceryListCardSkeleton() {
  return (
    <Card className="flex-row items-start gap-2 pr-(--card-spacing)">
      <CardHeader className="flex-1 gap-2">
        <Skeleton className="h-5 w-40" />
        <div className="flex h-4 items-center gap-3">
          <Skeleton className="h-1.5 flex-1" />
          <Skeleton className="ml-auto h-3.5 w-10" />
        </div>
      </CardHeader>
      <Skeleton className="-my-1.5 size-8 shrink-0 rounded-md" />
    </Card>
  );
}
