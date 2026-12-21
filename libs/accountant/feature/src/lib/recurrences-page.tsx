import { useAccountantEvents, useRecurrences, useStopRecurrence } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import {
  formatCents,
  monthOf,
  monthOfDay,
  signedAmount,
  type Recurrence,
  type TransactionKind,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { cn } from '@javel/shared-utils';
import { ArrowLeftIcon, CircleStopIcon, RepeatIcon } from 'lucide-react';
import { useState } from 'react';

import { AddTransactionMenu } from './add-transaction-menu.tsx';
import { RecurrenceForm } from './recurrence-form.tsx';
import { monthName } from './repeat-field.tsx';
import { TagChip } from './tag-chip.tsx';
import { TransactionIcon } from './transaction-icon.tsx';
import { useOpenAccount } from './use-open-account.ts';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId_/recurrences');

/** Whether the money of a recurrence leaves the account on screen, or comes in. */
function kindIn(recurrence: Recurrence, accountId: string): TransactionKind {
  if (recurrence.kind === 'TRANSFER') {
    return recurrence.account.id === accountId ? 'EXPENSE' : 'INCOME';
  }
  return recurrence.kind;
}

/** What comes back every month: the recurrences of an account, those of transfers coming in too. */
export function RecurrencesPage() {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const { accountId } = route.useParams();
  const account = useOpenAccount(accountId);
  useAccountantEvents();
  const recurrences = useRecurrences(accountId);
  const today = useToday();
  const month = monthOfDay(today);
  // Those that ended do not count any more.
  const ongoing = recurrences.filter(({ lastMonth }) => lastMonth === null || lastMonth >= month);
  const totalOf = (kind: TransactionKind) =>
    ongoing
      .filter((recurrence) => kindIn(recurrence, accountId) === kind)
      .reduce((total, { amount }) => total + amount, 0);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link
            to="/accounts/$accountId"
            params={{ accountId }}
            aria-label={t('recurrences.back', { name: account.name })}
          >
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="text-2xl font-semibold">{t('recurrences.title')}</h1>
          <p className="text-sm break-words text-muted-foreground">{account.name}</p>
        </div>
      </header>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(['EXPENSE', 'INCOME'] as const).map((kind) => (
          <Card key={kind} className="gap-1 px-4 py-3">
            <dt className="text-sm text-muted-foreground">{t(`recurrences.total.${kind}`)}</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {t('recurrences.perMonth', { amount: formatCents(totalOf(kind), locale) })}
            </dd>
          </Card>
        ))}
      </dl>

      {recurrences.length === 0 ? (
        <Card className="items-center text-center">
          <RepeatIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('recurrences.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('recurrences.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y" aria-label={t('recurrences.title')}>
            {recurrences.map((recurrence) => (
              <li key={recurrence.id}>
                <RecurrenceRow recurrence={recurrence} accountId={accountId} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AddTransactionMenu accountId={accountId} period={monthOf(today)} repeats onAdded={noop} />
    </div>
  );
}

function noop() {
  // The list shows what was added.
}

function RecurrenceRow({ recurrence, accountId }: { recurrence: Recurrence; accountId: string }) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const today = useToday();
  const stopRecurrence = useStopRecurrence();
  const [editing, setEditing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const kind = kindIn(recurrence, accountId);
  const isTransfer = recurrence.kind === 'TRANSFER';
  const label =
    isTransfer && kind === 'INCOME'
      ? t('transferForm.incomeLabel', { name: recurrence.account.name })
      : recurrence.label;
  const { day, firstMonth, lastMonth } = recurrence;
  const month = monthOfDay(today);
  const when = [
    t(day > 28 ? 'recurrences.everyLastDays' : 'recurrences.every', { day }),
    ...(firstMonth > month
      ? [t('recurrences.from', { month: monthName(firstMonth, locale) })]
      : []),
    ...(lastMonth === null
      ? []
      : [
          t(lastMonth < month ? 'recurrences.ended' : 'recurrences.until', {
            month: monthName(lastMonth, locale),
          }),
        ]),
  ].join(' · ');

  const confirmStop = async () => {
    try {
      await stopRecurrence.mutateAsync({ recurrenceId: recurrence.id, today });
    } catch {
      toast.error(t('recurrences.stopFailed'));
    }
  };

  return (
    <div className="flex min-h-16 items-center gap-3 py-2 pl-4 pr-2">
      <TransactionIcon kind={isTransfer ? 'TRANSFER' : kind} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium break-words">{label}</span>
        <span className="text-xs text-muted-foreground">{when}</span>
        {recurrence.tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {recurrence.tags.map((tag) => (
              <TagChip key={tag.id} tag={tag} />
            ))}
          </span>
        )}
      </div>
      <span
        className={cn(
          'shrink-0 text-sm font-medium tabular-nums',
          kind === 'INCOME' ? 'text-green-700 dark:text-green-400' : 'text-destructive',
        )}
      >
        {formatCents(signedAmount({ kind, amount: recurrence.amount }), locale)}
      </span>
      <OptionsMenu
        label={t('recurrences.menu', { label })}
        description={t('recurrences.menuDescription')}
        edit={{
          label: t('recurrences.edit'),
          onSelect: () => {
            setEditing(true);
          },
        }}
        remove={{
          label: t('recurrences.stop'),
          icon: CircleStopIcon,
          onSelect: () => {
            setStopping(true);
          },
        }}
      />
      <Sheet open={editing} onOpenChange={setEditing}>
        <RecurrenceForm
          recurrence={recurrence}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
      <ConfirmDeleteDialog
        title={t('recurrences.stopTitle', { label })}
        description={t('recurrences.stopDescription')}
        confirmLabel={t('recurrences.stopConfirm')}
        open={stopping}
        onOpenChange={setStopping}
        pending={stopRecurrence.isPending}
        onConfirm={() => {
          void confirmStop();
        }}
      />
    </div>
  );
}
