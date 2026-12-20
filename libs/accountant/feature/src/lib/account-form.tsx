import { useCreateAccount, useUpdateAccount } from '@javel/accountant-data';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  accountBodySchema,
  type AccountDetail,
  type AccountInput,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useId, useState } from 'react';

import { AmountField, amountText, readAmount } from './amount-field.tsx';

type FormTexts = { title: string; description: string; submit: string };
type AccountFieldsProps = {
  initial: AccountInput | undefined;
  texts: FormTexts;
  onSave: (input: AccountInput) => Promise<unknown>;
  onDone: () => void;
};

/** Creates an account, held by the user. */
export function NewAccountForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('accountant');
  const createAccount = useCreateAccount();

  return (
    <AccountFields
      initial={undefined}
      texts={{
        title: t('accountForm.addTitle'),
        description: t('accountForm.addDescription'),
        submit: t('accountForm.create'),
      }}
      onSave={createAccount.mutateAsync}
      onDone={onDone}
    />
  );
}

/** Changes the name and the starting balance of an account. */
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
      initial={account}
      texts={{
        title: t('accountForm.editTitle'),
        description: t('accountForm.editDescription'),
        submit: t('accountForm.save'),
      }}
      onSave={updateAccount.mutateAsync}
      onDone={onDone}
    />
  );
}

function AccountFields({ initial, texts, onSave, onDone }: AccountFieldsProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const nameId = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [balance, setBalance] = useState(amountText(initial?.initialBalance ?? null, locale));
  const [isSaving, setIsSaving] = useState(false);
  const input = accountBodySchema.safeParse({ name, initialBalance: readAmount(balance) ?? 0 });

  const submit = async () => {
    if (!input.success || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      await onSave(input.data);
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
      <AmountField
        label={t('accountForm.initialBalance')}
        hint={t('accountForm.initialBalanceHint')}
        value={balance}
        onChange={setBalance}
        signed
      />
    </SheetForm>
  );
}
