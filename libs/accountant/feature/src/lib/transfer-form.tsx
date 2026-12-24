import { useCreateRecurrence, useTransfer } from '@javel/accountant-data';
import {
  isUpcoming,
  isWithin,
  monthOfDay,
  transferBodySchema,
  type AccountSummary,
  type Period,
  type TagInput,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@javel/shared-ui/components/select';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { dateOfDay, formatDay } from '@javel/shared-utils/days';
import { useId, useState } from 'react';

import { AmountField, readAmount } from './amount-field.tsx';
import { DateField } from './date-field.tsx';
import { DebitedField } from './debited-field.tsx';
import { LabelField } from './label-field.tsx';
import { lastMonthOf, NO_REPEAT, RepeatField, type Repeat } from './repeat-field.tsx';
import { TagField } from './tag-field.tsx';
import type { SavedTransaction } from './transaction-form.tsx';
import { useToday } from './use-today.ts';

export type TransferFormProps = {
  /** The account on screen, which the money leaves unless told otherwise. */
  accountId: string;
  /** Every account of the user. */
  accounts: AccountSummary[];
  /** The days on screen: a transfer saved outside of them is told about, as it does not show. */
  period: Period;
  /** Whether it starts out repeating every month. */
  repeats?: boolean;
  /** Called once it is saved, with what it added to the account on screen, if anything. */
  onDone: (added: SavedTransaction | null) => void;
};

/** Moves money between two accounts: an expense of the first, an income of the second. */
export function TransferForm({
  accountId,
  accounts,
  period,
  repeats = false,
  onDone,
}: TransferFormProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const today = useToday();
  const transfer = useTransfer();
  const createRecurrence = useCreateRecurrence();
  const [repeat, setRepeat] = useState<Repeat>({ ...NO_REPEAT, repeats });
  const others = accounts.filter(({ id }) => id !== accountId);
  const [sourceId, setSourceId] = useState(accountId);
  // Empty until chosen, unless there is no choice.
  const [destinationId, setDestinationId] = useState(
    others.length === 1 ? (others[0]?.id ?? '') : '',
  );
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  // Transfers are immediate, unless told otherwise.
  const [debitedAt, setDebitedAt] = useState<string | null>(() => new Date().toISOString());
  const [tags, setTags] = useState<TagInput[]>([]);
  // Null until written: those proposed then follow the accounts chosen.
  const [expenseLabel, setExpenseLabel] = useState<string | null>(null);
  const [incomeLabel, setIncomeLabel] = useState<string | null>(null);

  const nameOf = (id: string) => accounts.find((account) => account.id === id)?.name ?? '';
  const source = nameOf(sourceId);
  const destination = nameOf(destinationId);
  // None is proposed for a side whose account is not chosen yet.
  const proposed = (key: 'expenseLabel' | 'incomeLabel', name: string) =>
    name === '' ? '' : t(`transferForm.${key}`, { name });
  const labels = {
    expense: expenseLabel ?? proposed('expenseLabel', destination),
    income: incomeLabel ?? proposed('incomeLabel', source),
  };
  const body = transferBodySchema.safeParse({
    sourceAccountId: sourceId,
    destinationAccountId: destinationId,
    amount: readAmount(amount),
    date,
    expenseLabel: labels.expense,
    incomeLabel: labels.income,
    debitedAt,
    tags,
  });
  const lastMonth = lastMonthOf(monthOfDay(date), repeat.months);
  const canSave =
    body.success &&
    (!repeat.repeats || lastMonth !== undefined) &&
    !transfer.isPending &&
    !createRecurrence.isPending;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    let recurrenceId: string | undefined;
    try {
      if (repeat.repeats) {
        const { sourceAccountId, date: firstDate, ...rest } = body.data;
        const recurrence = await createRecurrence.mutateAsync({
          accountId: sourceAccountId,
          body: { ...rest, kind: 'TRANSFER', firstDate, lastMonth: lastMonth ?? null },
        });
        recurrenceId = recurrence.id;
        toast.success(t('repeat.created'));
      } else {
        await transfer.mutateAsync(body.data);
      }
    } catch {
      toast.error(t(repeat.repeats ? 'repeat.failed' : 'transferForm.failed'));
      return;
    }
    const addedKind =
      sourceId === accountId ? 'EXPENSE' : destinationId === accountId ? 'INCOME' : null;
    if (addedKind === null) {
      toast.success(t('transferForm.elsewhere', { source, destination }));
    } else if (!isWithin(date, period)) {
      toast.success(
        t('transactionForm.outsidePeriod', { date: formatDay(dateOfDay(date), locale) }),
      );
    }
    if (addedKind === null) {
      onDone(null);
      return;
    }
    const label = addedKind === 'EXPENSE' ? body.data.expenseLabel : body.data.incomeLabel;
    onDone({
      kind: addedKind,
      label,
      // New tags are not in any filter yet.
      tags: tags.flatMap((tag) => ('id' in tag ? [tag] : [])),
      // The API does not tell the ids of a transfer.
      match:
        recurrenceId === undefined
          ? { kind: addedKind, label, amount: body.data.amount, date: body.data.date }
          : { recurrenceId },
    });
  };

  return (
    <SheetForm
      title={t('transferForm.title')}
      description={t('transferForm.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t('transferForm.submit')}
        </Button>
      }
    >
      {/* Choosing the account of the other side swaps them. */}
      <AccountField
        label={t('transferForm.source')}
        accounts={accounts}
        value={sourceId}
        onChange={(id) => {
          if (id === destinationId) {
            setDestinationId(sourceId);
          }
          setSourceId(id);
        }}
      />
      <AccountField
        label={t('transferForm.destination')}
        accounts={accounts}
        value={destinationId}
        onChange={(id) => {
          if (id === sourceId) {
            setSourceId(destinationId);
          }
          setDestinationId(id);
        }}
        hint={others.length === 0 ? t('transferForm.noOtherAccount') : undefined}
      />
      <LabelField
        label={t('transferForm.sourceLabel')}
        value={labels.expense}
        onChange={setExpenseLabel}
      />
      <LabelField
        label={t('transferForm.destinationLabel')}
        value={labels.income}
        onChange={setIncomeLabel}
      />
      <AmountField label={t('transactionForm.amount')} value={amount} onChange={setAmount} />
      <DateField
        label={t('transactionForm.date')}
        value={date}
        onChange={setDate}
        hint={isUpcoming({ date }, today) ? t('transferForm.upcomingHint') : undefined}
      />
      <DebitedField
        label={t('debited.TRANSFER.label')}
        value={debitedAt}
        onChange={setDebitedAt}
        hint={repeat.repeats ? t('debited.everyMonth') : undefined}
      />
      <TagField accountId={accountId} value={tags} onChange={setTags} />
      <RepeatField value={repeat} onChange={setRepeat} firstDate={date} />
    </SheetForm>
  );
}

function AccountField({
  label,
  accounts,
  value,
  onChange,
  hint,
}: {
  label: string;
  accounts: AccountSummary[];
  /** The id of an account; empty when none is chosen. */
  value: string;
  onChange: (accountId: string) => void;
  hint?: string | undefined;
}) {
  const { t } = useTranslation('accountant');
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange} disabled={hint !== undefined}>
        <SelectTrigger
          id={id}
          className="w-full data-[size=default]:h-10"
          aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        >
          <SelectValue placeholder={t('transferForm.choose')} />
        </SelectTrigger>
        <SelectContent position="popper">
          {accounts.map((account) => (
            <SelectItem key={account.id} value={account.id} className="min-h-9">
              {account.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint !== undefined && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}
