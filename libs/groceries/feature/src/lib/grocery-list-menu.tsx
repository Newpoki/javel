import { useSetAllProductsChecked } from '@javel/groceries-data';
import { useNavigate } from '@javel/groceries-router';
import type { GroceryListDetail } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import {
  CheckCheckIcon,
  EllipsisVerticalIcon,
  LogOutIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';

import { DeleteGroceryListDialog } from './delete-grocery-list-dialog.tsx';
import { LeaveGroceryListDialog } from './leave-grocery-list-dialog.tsx';
import { ListMembers } from './list-members.tsx';
import { RenameGroceryListDrawer } from './rename-grocery-list-drawer.tsx';
import { ShareListButton } from './share-list-button.tsx';
import { ShareListDrawer } from './share-list-drawer.tsx';
import { TALL_DRAWER_CLASS } from './tall-drawer.ts';

export type GroceryListMenuProps = {
  list: GroceryListDetail;
  /** Whether some products of the list are still to buy. */
  hasUnchecked: boolean;
  /** Whether some products of the list are in the cart. */
  hasChecked: boolean;
};

/**
 * Button opening the options of a grocery list in a drawer covering most of
 * the screen: rename the list, check or uncheck all its products, share it, see who uses it,
 * delete it. Guests can neither rename, share nor delete it, but leave it.
 */
export function GroceryListMenu({ list, hasUnchecked, hasChecked }: GroceryListMenuProps) {
  const { t } = useTranslation('groceries');
  const navigate = useNavigate();
  const setAllChecked = useSetAllProductsChecked(list.id);
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const isOwner = list.role === 'owner';
  const goToLists = () => {
    void navigate({ to: '/' });
  };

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
          drawerClassName={TALL_DRAWER_CLASS}
          dialogClassName="gap-0 p-0 pt-6"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-2 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            <ResponsiveDialogHeader className="sr-only">
              <ResponsiveDialogTitle>{t('menu.title')}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>{t('menu.description')}</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <div className="flex items-start justify-between gap-2 p-4">
              <section className="flex flex-col items-start gap-1">
                {isOwner && (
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
                )}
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
              {isOwner && (
                <ShareListButton
                  onClick={choose(() => {
                    setSharing(true);
                  })}
                />
              )}
            </div>
            <div className="px-4 empty:hidden">
              <ListMembers list={list} />
            </div>
            {/* At the very bottom of the drawer, apart from the everyday options. */}
            <section className="mt-auto p-4">
              <Button
                variant="ghost"
                size="lg"
                className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                onClick={choose(() => {
                  if (isOwner) {
                    setDeleting(true);
                  } else {
                    setLeaving(true);
                  }
                })}
              >
                {isOwner ? <Trash2Icon aria-hidden /> : <LogOutIcon aria-hidden />}
                {isOwner ? t('menu.delete') : t('menu.leave')}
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
        onDeleted={goToLists}
      />
      <ShareListDrawer list={list} open={sharing} onOpenChange={setSharing} />
      <LeaveGroceryListDialog
        list={list}
        open={leaving}
        onOpenChange={setLeaving}
        onLeft={goToLists}
      />
    </>
  );
}
