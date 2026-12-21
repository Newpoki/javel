import { useCreateAccount, useUpdateAccount } from '@javel/accountant-data';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  updateAccountBodySchema,
  type AccountDetail,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useId, useState } from 'react';

import { AmountField, amountText, readAmount } from './amount-field.tsx';
import { useToday } from './use-today.ts';

type FormTexts = { title: string; description: string; submit: string };
type AccountFieldsProps = {
  initialName: string;
  texts: FormTexts;
  /** Whether to ask what the account holds: only when it is created, as it never changes then. */
  withBalance: boolean;
  onSave: (name: string, initialBalance: number) => Promise<unknown>;
  onDone: () => void;
};

/** Creates an account, held by the user, with what it holds as its opening transaction. */
export function NewAccountForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('accountant');
  const createAccount = useCreateAccount();
  const today = useToday();

  return (
    <AccountFields
      initialName=""
      texts={{
        title: t('accountForm.addTitle'),
        description: t('accountForm.addDescription'),
        submit: t('accountForm.create'),
      }}
      withBalance
      onSave={(name, initialBalance) =>
        createAccount.mutateAsync({
          name,
          initialBalance,
          openingLabel: t('accountForm.openingLabel'),
          today,
        })
      }
      onDone={onDone}
    />
  );
}

/** Renames an account: its starting balance never changes. */
export function EditAccountForm({
  account,
  onDone,
}: {
  account: AccountDetail;
  onDone: () => void;
}) {
  const { t } = useTranslation('accountant');
  const updateAccount = useUpdateAccount(account.id);

  return (
    <AccountFields
      initialName={account.name}
      texts={{
        title: t('accountForm.editTitle'),
        description: t('accountForm.editDescription'),
        submit: t('accountForm.save'),
      }}
      withBalance={false}
      onSave={(name) => updateAccount.mutateAsync({ name })}
      onDone={onDone}
    />
  );
}

function AccountFields({ initialName, texts, withBalance, onSave, onDone }: AccountFieldsProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const nameId = useId();
  const [name, setName] = useState(initialName);
  const [balance, setBalance] = useState(amountText(null, locale));
  const [isSaving, setIsSaving] = useState(false);
  const input = updateAccountBodySchema.safeParse({ name });

  const submit = async () => {
    if (!input.success || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      await onSave(input.data.name, readAmount(balance) ?? 0);
    } catch {
      toast.error(t('accountForm.failed'));
      setIsSaving(false);
      return;
    }
    onDone();
  };

  return (
    <SheetForm
      title={texts.title}
      description={texts.description}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!input.success || isSaving}>
          {texts.submit}
        </Button>
      }
    >
      <Field>
        <FieldLabel htmlFor={nameId}>{t('accountForm.name')}</FieldLabel>
        <Input
          id={nameId}
          className="h-10"
          autoComplete="off"
          maxLength={ACCOUNT_NAME_MAX_LENGTH}
          placeholder={t('accountForm.namePlaceholder')}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </Field>
      {withBalance && (
        <AmountField
          label={t('accountForm.initialBalance')}
          hint={t('accountForm.initialBalanceHint')}
          value={balance}
          onChange={setBalance}
          signed
        />
      )}
    </SheetForm>
  );
}
