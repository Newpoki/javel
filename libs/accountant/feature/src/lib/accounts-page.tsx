import { useAccountantEvents, useAccounts, useReorderAccounts } from '@javel/accountant-data';
import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { InstallDrawer } from '@javel/shared-ui/components/install-drawer';
import { ReorderableList, SaveOrderButton } from '@javel/shared-ui/components/reorderable-list';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { useReordering } from '@javel/shared-ui/hooks/use-reordering';
import { PlusIcon, WalletIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountCard } from './account-card.tsx';
import { NewAccountForm } from './account-form.tsx';
import { useToday } from './use-today.ts';

/**
 * The accounts of the user and what they hold today, which they can reorder; the floating button
 * adds one.
 */
export function AccountsPage() {
  const { t } = useTranslation('accountant');
  const accounts = useAccounts(useToday());
  useAccountantEvents();
  const [adding, setAdding] = useState(false);
  const { mutateAsync: reorderAccounts } = useReorderAccounts();
  const reordering = useReordering({ enabled: accounts.length > 0, onSave: reorderAccounts });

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
        <ReorderableList
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
          items={accounts}
          reordering={reordering}
          renderItem={(account, active) => <AccountCard account={account} reordering={active} />}
        />
      )}

      <InstallDrawer app="accountant" name={t('appName')} />
      {reordering.order !== undefined ? (
        <SaveOrderButton reordering={reordering} />
      ) : (
        <FloatingActionButton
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
