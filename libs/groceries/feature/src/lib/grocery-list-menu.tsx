import { useSetAllProductsChecked } from '@javel/groceries-data';
import type { GroceryListDetail } from '@javel/groceries-utils';
import { useNavigate } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { Separator } from '@javel/shared-ui/components/separator';
import { toast } from '@javel/shared-ui/components/sonner';
import {
  CheckCheckIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';

import { DeleteGroceryListDialog } from './delete-grocery-list-dialog.tsx';
import { RenameGroceryListDrawer } from './rename-grocery-list-drawer.tsx';

export type GroceryListMenuProps = {
  list: GroceryListDetail;
  /** Whether some products of the list are still to buy. */
  hasUnchecked: boolean;
  /** Whether some products of the list are in the cart. */
  hasChecked: boolean;
};

/**
 * Button opening the options of a grocery list in a drawer covering most of
 * the screen: rename the list, check or uncheck all its products, delete it.
 */
export function GroceryListMenu({ list, hasUnchecked, hasChecked }: GroceryListMenuProps) {
  const { t } = useTranslation('groceries');
  const navigate = useNavigate();
  const setAllChecked = useSetAllProductsChecked(list.id);
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /** Closes the menu, then runs the chosen option. */
  const choose = (option: () => void) => () => {
    setOpen(false);
    option();
  };
  const checkAll = (checked: boolean) => () => {
    setAllChecked.mutate(checked, {
      onError: () => {
        toast.error(t('menu.checkAllFailed'));
      },
    });
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        className="-mr-2 shrink-0"
        aria-label={t('menu.open')}
        onClick={() => {
          setOpen(true);
        }}
      >
        <EllipsisVerticalIcon aria-hidden />
      </Button>

      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent
          // On phones, leaves the top 10% of the screen showing the page behind.
          drawerClassName="h-[90dvh] data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-[90dvh]"
          dialogClassName="gap-0 p-0 pt-6"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-2 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            <ResponsiveDialogHeader className="sr-only">
              <ResponsiveDialogTitle>{t('menu.title')}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>{t('menu.description')}</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <section className="flex flex-col items-start p-4">
              <Button
                variant="ghost"
                size="lg"
                onClick={choose(() => {
                  setRenaming(true);
                })}
              >
                <PencilIcon aria-hidden />
                {t('menu.rename')}
              </Button>
            </section>
            <Separator />
            <section className="flex flex-col items-start gap-1 p-4">
              <Button
                variant="ghost"
                size="lg"
                disabled={!hasUnchecked}
                onClick={choose(checkAll(true))}
              >
                <CheckCheckIcon aria-hidden />
                {t('menu.checkAll')}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                disabled={!hasChecked}
                onClick={choose(checkAll(false))}
              >
                <RotateCcwIcon aria-hidden />
                {t('menu.uncheckAll')}
              </Button>
            </section>
            {/* At the very bottom of the drawer, apart from the everyday options. */}
            <section className="mt-auto p-4">
              <Button
                variant="ghost"
                size="lg"
                className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                onClick={choose(() => {
                  setDeleting(true);
                })}
              >
                <Trash2Icon aria-hidden />
                {t('menu.delete')}
              </Button>
            </section>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <RenameGroceryListDrawer list={list} open={renaming} onOpenChange={setRenaming} />
      <DeleteGroceryListDialog
        list={list}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => {
          void navigate({ to: '/groceries' });
        }}
      />
    </>
  );
}
