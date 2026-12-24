import {
  useAddTransaction,
  useCreateRecurrence,
  useDeleteTransaction,
  useUpdateTransaction,
} from '@javel/accountant-data';
import {
  isUpcoming,
  isWithin,
  monthOfDay,
  TRANSACTION_LABEL_MAX_LENGTH,
  transactionBodySchema,
  type Period,
  type TagInput,
  type Transaction,
  type TransactionMatch,
  type TransactionKind,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { dateOfDay, formatDay } from '@javel/shared-utils/days';
import { Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';

import { AmountField, amountText, readAmount } from './amount-field.tsx';
import { CardPaymentOrigin } from './card-payment-origin.tsx';
import { DateField } from './date-field.tsx';
import { DebitedField } from './debited-field.tsx';
import { lastMonthOf, NO_REPEAT, RepeatField, type Repeat } from './repeat-field.tsx';
import { TagField } from './tag-field.tsx';
import { TransactionAuthor } from './transaction-author.tsx';
import { useToday } from './use-today.ts';

/** What tells whether the filters show a transaction. */
export type SavedTransaction = Pick<Transaction, 'kind' | 'label'> & {
  tags: readonly { id: string }[];
  /** What to find it by in the list. */
  match: TransactionMatch;
};

export type TransactionFormProps = {
  accountId: string;
  kind: TransactionKind;
  /** The transaction to change; a new one without it. */
  transaction?: Transaction;
  /** Whether to tell who added the transaction, in an account shared with others. */
  showAuthor?: boolean;
  /** The days on screen: a transaction saved outside of them is told about, as it does not show. */
  period: Period;
  /** Whether a new transaction starts out repeating every month. */
  repeats?: boolean;
  /** Called once it is saved, or deleted: then without it. */
  onDone: (saved?: SavedTransaction) => void;
};

/** Adds an expense or an income to an account, or changes one, which its last button deletes. */
export function TransactionForm({
  accountId,
  kind,
  transaction,
  showAuthor = false,
  period,
  repeats: repeatsAtFirst = false,
  onDone,
}: TransactionFormProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const today = useToday();
  const addTransaction = useAddTransaction(accountId);
  const updateTransaction = useUpdateTransaction(accountId);
  const createRecurrence = useCreateRecurrence();
  const [repeat, setRepeat] = useState<Repeat>({ ...NO_REPEAT, repeats: repeatsAtFirst });
  const labelId = useId();
  const [label, setLabel] = useState(transaction?.label ?? '');
  const [amount, setAmount] = useState(amountText(transaction?.amount ?? null, locale));
  const [date, setDate] = useState(transaction?.date ?? today);
  const [debitedAt, setDebitedAt] = useState(transaction?.debitedAt ?? null);
  const [tags, setTags] = useState<TagInput[]>(
    () => transaction?.tags.map(({ id }) => ({ id })) ?? [],
  );
  const transferAccount = transaction?.transferAccount ?? null;
  const isExpense = kind === 'EXPENSE';
  const body = transactionBodySchema.safeParse({
    kind,
    label,
    amount: readAmount(amount),
    date,
    debitedAt,
    tags,
  });
  const repeats = transaction === undefined && repeat.repeats;
  const lastMonth = lastMonthOf(monthOfDay(date), repeat.months);
  const canSave =
    body.success &&
    (!repeats || lastMonth !== undefined) &&
    !addTransaction.isPending &&
    !updateTransaction.isPending &&
    !createRecurrence.isPending;

  const title =
    transaction === undefined
      ? t(isExpense ? 'transactionForm.addExpense' : 'transactionForm.addIncome')
      : t(isExpense ? 'transactionForm.editExpense' : 'transactionForm.editIncome');

  const submit = async () => {
    if (!canSave) {
      return;
    }
    if (repeats) {
      const { date: firstDate, ...rest } = body.data;
      try {
        const recurrence = await createRecurrence.mutateAsync({
          accountId,
          body: { ...rest, kind, firstDate, lastMonth: lastMonth ?? null },
        });
        toast.success(t('repeat.created'));
        onDone({
          kind,
          label: rest.label,
          tags: recurrence.tags,
          match: { recurrenceId: recurrence.id },
        });
      } catch {
        toast.error(t('repeat.failed'));
      }
      return;
    }
    let saved: Transaction;
    try {
      saved = await (transaction === undefined
        ? addTransaction.mutateAsync(body.data)
        : updateTransaction.mutateAsync({ transactionId: transaction.id, body: body.data }));
    } catch {
      toast.error(t('transactionForm.failed'));
      return;
    }
    if (!isWithin(date, period)) {
      toast.success(
        t('transactionForm.outsidePeriod', { date: formatDay(dateOfDay(date), locale) }),
      );
    }
    onDone({ ...saved, match: { id: saved.id } });
  };

  return (
    <SheetForm
      title={title}
      description={t('transactionForm.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t(transaction === undefined ? 'transactionForm.add' : 'transactionForm.save')}
        </Button>
      }
    >
      {showAuthor && transaction !== undefined && <TransactionAuthor transaction={transaction} />}
      {transaction !== undefined && transaction.cardPayment !== null && (
        <div className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          <p>{t('cardPayment.hint')}</p>
          <CardPaymentOrigin cardPayment={transaction.cardPayment} />
        </div>
      )}
      <Field>
        <FieldLabel htmlFor={labelId}>{t('transactionForm.label')}</FieldLabel>
        <Input
          id={labelId}
          className="h-10"
          autoComplete="off"
          maxLength={TRANSACTION_LABEL_MAX_LENGTH}
          placeholder={t(
            isExpense ? 'transactionForm.expensePlaceholder' : 'transactionForm.incomePlaceholder',
          )}
          value={label}
          onChange={(event) => {
            setLabel(event.target.value);
          }}
        />
      </Field>
      {transferAccount !== null && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {t('transactionForm.transferHint', { name: transferAccount.name })}
        </p>
      )}
      {(transaction?.recurrenceId ?? null) !== null && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {t('transactionForm.recurrenceHint')}
        </p>
      )}
      <AmountField label={t('transactionForm.amount')} value={amount} onChange={setAmount} />
      <DateField
        label={t('transactionForm.date')}
        value={date}
        onChange={setDate}
        hint={isUpcoming({ date }, today) ? t('transactionForm.upcomingHint') : undefined}
      />
      <DebitedField
        label={transferAccount === null ? t(`debited.${kind}.label`) : t('debited.TRANSFER.label')}
        value={debitedAt}
        onChange={setDebitedAt}
        hint={repeats ? t('debited.firstMonth') : undefined}
      />
      <TagField accountId={accountId} value={tags} onChange={setTags} />
      {transaction === undefined && (
        <RepeatField value={repeat} onChange={setRepeat} firstDate={date} />
      )}
      {transaction !== undefined && (
        <DeleteTransactionButton accountId={accountId} transaction={transaction} onDone={onDone} />
      )}
    </SheetForm>
  );
}

function DeleteTransactionButton({
  accountId,
  transaction,
  onDone,
}: {
  accountId: string;
  transaction: Transaction;
  onDone: () => void;
}) {
  const { t } = useTranslation('accountant');
  const deleteTransaction = useDeleteTransaction(accountId);
  const [confirming, setConfirming] = useState(false);

  const confirm = async () => {
    try {
      await deleteTransaction.mutateAsync(transaction.id);
    } catch {
      toast.error(t('transactionForm.deleteFailed'));
      return;
    }
    onDone();
  };

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        className="w-full"
        onClick={() => {
          setConfirming(true);
        }}
      >
        <Trash2Icon aria-hidden />
        {t('transactionForm.delete')}
      </Button>
      <ConfirmDeleteDialog
        title={t('transactionForm.deleteTitle', { label: transaction.label })}
        description={[
          transaction.transferAccount === null
            ? t('transactionForm.deleteDescription')
            : t('transactionForm.deleteTransferDescription', {
                name: transaction.transferAccount.name,
              }),
          ...(transaction.recurrenceId === null
            ? []
            : [t('transactionForm.deleteRecurrenceDescription')]),
        ].join(' ')}
        open={confirming}
        onOpenChange={setConfirming}
        pending={deleteTransaction.isPending}
        onConfirm={() => {
          void confirm();
        }}
      />
    </>
  );
}
