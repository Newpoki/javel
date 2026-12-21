import { useUpdateRecurrence } from '@javel/accountant-data';
import {
  monthCount,
  recurrenceUpdateSchema,
  type Recurrence,
  type TagInput,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useId, useState } from 'react';

import { AmountField, amountText, readAmount } from './amount-field.tsx';
import { LabelField } from './label-field.tsx';
import { lastMonthOf, MonthsField } from './repeat-field.tsx';
import { TagField } from './tag-field.tsx';
import { useToday } from './use-today.ts';

export type RecurrenceFormProps = {
  recurrence: Recurrence;
  onDone: () => void;
};

/** Changes a recurrence: its transactions to come, and those of the months after. */
export function RecurrenceForm({ recurrence, onDone }: RecurrenceFormProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const today = useToday();
  const updateRecurrence = useUpdateRecurrence();
  const dayId = useId();
  const isTransfer = recurrence.kind === 'TRANSFER';
  const [label, setLabel] = useState(recurrence.label);
  const [incomeLabel, setIncomeLabel] = useState(recurrence.incomeLabel ?? '');
  const [amount, setAmount] = useState(amountText(recurrence.amount, locale));
  const [day, setDay] = useState(String(recurrence.day));
  const [months, setMonths] = useState(
    recurrence.lastMonth === null
      ? ''
      : String(monthCount(recurrence.firstMonth, recurrence.lastMonth)),
  );
  const [tags, setTags] = useState<TagInput[]>(() => recurrence.tags.map(({ id }) => ({ id })));
  const lastMonth = lastMonthOf(recurrence.firstMonth, months);
  const body = recurrenceUpdateSchema.safeParse({
    label,
    ...(isTransfer ? { incomeLabel } : {}),
    amount: readAmount(amount),
    day: Number(day),
    lastMonth,
    tags,
    today,
  });
  const canSave = body.success && !updateRecurrence.isPending;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    try {
      await updateRecurrence.mutateAsync({ recurrenceId: recurrence.id, body: body.data });
    } catch {
      toast.error(t('repeat.failed'));
      return;
    }
    onDone();
  };

  return (
    <SheetForm
      title={t('recurrenceForm.title')}
      description={t('recurrenceForm.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t('transactionForm.save')}
        </Button>
      }
    >
      {isTransfer ? (
        <>
          <LabelField label={t('transferForm.sourceLabel')} value={label} onChange={setLabel} />
          <LabelField
            label={t('transferForm.destinationLabel')}
            value={incomeLabel}
            onChange={setIncomeLabel}
          />
        </>
      ) : (
        <LabelField label={t('transactionForm.label')} value={label} onChange={setLabel} />
      )}
      <AmountField label={t('transactionForm.amount')} value={amount} onChange={setAmount} />
      <Field>
        <FieldLabel htmlFor={dayId}>{t('recurrenceForm.day')}</FieldLabel>
        <Input
          id={dayId}
          className="h-10 tabular-nums"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          value={day}
          aria-invalid={!recurrenceUpdateSchema.shape.day.safeParse(Number(day)).success}
          aria-describedby={`${dayId}-hint`}
          onChange={(event) => {
            setDay(event.target.value.replaceAll(/\D/gu, ''));
          }}
        />
        <FieldDescription id={`${dayId}-hint`}>{t('recurrenceForm.dayHint')}</FieldDescription>
      </Field>
      <MonthsField firstMonth={recurrence.firstMonth} value={months} onChange={setMonths} />
      <TagField accountId={recurrence.account.id} value={tags} onChange={setTags} />
    </SheetForm>
  );
}
