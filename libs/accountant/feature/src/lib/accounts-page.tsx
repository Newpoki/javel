import { useAccountantEvents, useAccounts, useReorderAccounts } from '@javel/accountant-data';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { InstallDrawer } from '@javel/shared-ui/components/install-drawer';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { PlusIcon, WalletIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { NewAccountForm } from './account-form.tsx';
import { ReorderableAccounts } from './reorderable-accounts.tsx';
import { useTapOutside } from './use-tap-outside.ts';
import { useToday } from './use-today.ts';

/**
 * The accounts of the user and what they hold today; the floating button adds one. Holding an
 * account lets the user reorder them all: the floating button then saves their order, as does a tap
 * anywhere but on an account. Leaving the page another way or pressing Escape gives it up.
 */
export function AccountsPage() {
  const { t } = useTranslation('accountant');
  const accounts = useAccounts(useToday());
  useAccountantEvents();
  const [adding, setAdding] = useState(false);
  const reorder = useReorderAccounts();
  /** The ids of the accounts in the order being chosen, while they are reordered. */
  const [order, setOrder] = useState<readonly string[]>();
  const reordering = order !== undefined && accounts.length > 0;
  const saving = reorder.isPending;

  useEffect(() => {
    if (!reordering || saving) {
      return undefined;
    }
    const cancel = (event: KeyboardEvent) => {
      // Escape first drops the account moved with the keyboard.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setOrder(undefined);
      }
    };
    document.addEventListener('keydown', cancel);
    return () => {
      document.removeEventListener('keydown', cancel);
    };
  }, [reordering, saving]);

  const save = async (accountIds: readonly string[]) => {
    try {
      await reorder.mutateAsync(accountIds);
      setOrder(undefined);
    } catch {
      toast.error(t('accounts.orderFailed'));
    }
  };

  useTapOutside({
    enabled: reordering && !saving,
    // Closing the message of a failure must not try again.
    inside: '[data-reorder-control], [data-sonner-toaster]',
    onTap: () => {
      if (order !== undefined) {
        void save(order);
      }
    },
  });

  return (
    <div className="flex flex-col gap-6 pb-24">
      <h1 className="text-2xl font-semibold">{t('accounts.title')}</h1>

      {accounts.length === 0 ? (
        <Card className="items-center text-center">
          <WalletIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('accounts.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('accounts.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ReorderableAccounts accounts={accounts} order={order} onOrderChange={setOrder} />
      )}
      <p role="status" className="sr-only">
        {reordering && t('accounts.reordering')}
      </p>

      <InstallDrawer app="accountant" name={t('appName')} />
      {reordering ? (
        <FloatingActionButton
          key="save"
          data-reorder-control
          className="px-5"
          disabled={saving}
          onClick={() => {
            void save(order);
          }}
        >
          {t('accounts.saveOrder')}
        </FloatingActionButton>
      ) : (
        <FloatingActionButton
          key="add"
          aria-label={t('accounts.add')}
          onClick={() => {
            setAdding(true);
          }}
        >
          <PlusIcon aria-hidden />
        </FloatingActionButton>
      )}
      <Sheet open={adding} onOpenChange={setAdding}>
        <NewAccountForm
          onDone={() => {
            setAdding(false);
          }}
        />
      </Sheet>
    </div>
  );
}
