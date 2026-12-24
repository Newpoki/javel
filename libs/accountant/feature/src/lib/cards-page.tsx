import { useAccountantEvents, useCards, useDeleteCard } from '@javel/accountant-data';
import { getRouteApi } from '@javel/accountant-router';
import type { Card as PaymentCard } from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { formatShortDay } from '@javel/shared-utils/days';
import { CreditCardIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { AccountHeader } from './account-header.tsx';
import { BankCard } from './bank-card.tsx';
import { EditCardForm, NewCardForm } from './card-form.tsx';
import { useOpenAccount } from './use-open-account.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId_/cards');

/**
 * The cards of the user whose payments are added to an account by their phone; the floating button
 * adds one.
 */
export function CardsPage() {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const { accountId } = route.useParams();
  const account = useOpenAccount(accountId);
  useAccountantEvents();
  const cards = useCards(accountId);
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <AccountHeader account={account} />

      {cards.length === 0 ? (
        <Card className="items-center text-center">
          <CreditCardIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('cards.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('cards.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2" aria-label={t('cards.title')}>
          {cards.map((card) => (
            <li key={card.id} className="flex flex-col gap-1">
              <BankCard
                skin={card.skin}
                holderName={card.holderName}
                lastDigits={card.lastDigits}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {card.lastUsedAt === null
                    ? t('cards.neverUsed')
                    : t('cards.lastUsed', {
                        day: formatShortDay(new Date(card.lastUsedAt), locale),
                      })}
                </p>
                <CardMenu accountId={accountId} card={card} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <FloatingActionButton
        aria-label={t('cards.add')}
        onClick={() => {
          setAdding(true);
        }}
      >
        <PlusIcon aria-hidden />
      </FloatingActionButton>
      <Sheet open={adding} onOpenChange={setAdding}>
        <NewCardForm
          accountId={accountId}
          onDone={() => {
            setAdding(false);
          }}
        />
      </Sheet>
    </div>
  );
}

/** Button opening the options of a card: edit it or delete it. */
function CardMenu({ accountId, card }: { accountId: string; card: PaymentCard }) {
  const { t } = useTranslation('accountant');
  const deleteCard = useDeleteCard(accountId);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const digits = card.lastDigits;

  const confirmDeletion = async () => {
    try {
      await deleteCard.mutateAsync(card.id);
    } catch {
      toast.error(t('cards.deleteFailed'));
    }
  };

  return (
    <>
      <OptionsMenu
        label={t('cards.menu', { digits })}
        description={t('cards.menuDescription')}
        edit={{
          label: t('cards.edit'),
          onSelect: () => {
            setEditing(true);
          },
        }}
        remove={{
          label: t('cards.delete'),
          onSelect: () => {
            setDeleting(true);
          },
        }}
      />
      <Sheet open={editing} onOpenChange={setEditing}>
        <EditCardForm
          accountId={accountId}
          card={card}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
      <ConfirmDeleteDialog
        title={t('cards.deleteTitle', { digits })}
        description={t('cards.deleteDescription')}
        open={deleting}
        onOpenChange={setDeleting}
        pending={deleteCard.isPending}
        onConfirm={() => {
          void confirmDeletion();
        }}
      />
    </>
  );
}
