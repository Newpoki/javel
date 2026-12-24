import { useCreateCard, useUpdateCard } from '@javel/accountant-data';
import {
  CARD_DIGITS,
  CARD_HOLDER_MAX_LENGTH,
  cardBodySchema,
  DEFAULT_CARD_SKIN,
  knownCardSkin,
  type Card,
  type CardBody,
  type CardSkin,
} from '@javel/accountant-utils';
import { useSession } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useId, useState } from 'react';

import { BankCard } from './bank-card.tsx';
import { CardSetup } from './card-setup.tsx';
import { cardSkinGroups, useCardName } from './card-skins.ts';

/** Adds a card, then tells how to set the phone up with its token. */
export function NewCardForm({ accountId, onDone }: { accountId: string; onDone: () => void }) {
  const createCard = useCreateCard(accountId);
  const [token, setToken] = useState<string | null>(null);

  return token === null ? (
    <CardFields
      onSave={async (body) => {
        const created = await createCard.mutateAsync(body);
        setToken(created.token);
      }}
    />
  ) : (
    <CardSetup token={token} onDone={onDone} />
  );
}

export type EditCardFormProps = { accountId: string; card: Card; onDone: () => void };

export function EditCardForm({ accountId, card, onDone }: EditCardFormProps) {
  const updateCard = useUpdateCard(accountId, card.id);

  return (
    <CardFields
      card={card}
      onSave={async (body) => {
        await updateCard.mutateAsync(body);
        onDone();
      }}
    />
  );
}

type CardFieldsProps = {
  /** The card to change; a new one without it. */
  card?: Card;
  onSave: (body: CardBody) => Promise<void>;
};

function CardFields({ card, onSave }: CardFieldsProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const session = useSession();
  const [skin, setSkin] = useState(
    card === undefined ? DEFAULT_CARD_SKIN : knownCardSkin(card.skin),
  );
  const [holderName, setHolderName] = useState(
    card?.holderName ?? session?.user.name.slice(0, CARD_HOLDER_MAX_LENGTH) ?? '',
  );
  const [lastDigits, setLastDigits] = useState(card?.lastDigits ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const body = cardBodySchema.safeParse({ skin, holderName, lastDigits });
  const canSave = body.success && !isSaving;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    try {
      await onSave(body.data);
    } catch {
      toast.error(t('cardForm.failed'));
      setIsSaving(false);
    }
  };

  return (
    <SheetForm
      title={t(card === undefined ? 'cardForm.addTitle' : 'cardForm.editTitle')}
      description={t('cardForm.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t(card === undefined ? 'cardForm.create' : 'cardForm.save')}
        </Button>
      }
    >
      {card === undefined && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">{t('cardForm.iphoneOnly')}</p>
      )}
      <figure aria-label={t('cardForm.preview')} className="mx-auto w-full max-w-72">
        <BankCard skin={skin} holderName={holderName} lastDigits={lastDigits} />
      </figure>
      <Field>
        <FieldLabel htmlFor={`${id}-digits`}>{t('cardForm.digits')}</FieldLabel>
        <Input
          id={`${id}-digits`}
          className="h-10"
          autoComplete="off"
          inputMode="numeric"
          value={lastDigits}
          aria-describedby={`${id}-help`}
          onChange={(event) => {
            setLastDigits(event.target.value.replaceAll(/\D/gu, '').slice(0, CARD_DIGITS));
          }}
        />
        <FieldDescription id={`${id}-help`}>{t('cardForm.digitsHelp')}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-holder`}>{t('cardForm.holder')}</FieldLabel>
        <Input
          id={`${id}-holder`}
          className="h-10"
          autoComplete="off"
          maxLength={CARD_HOLDER_MAX_LENGTH}
          value={holderName}
          onChange={(event) => {
            setHolderName(event.target.value);
          }}
        />
      </Field>
      <CardSkinField value={skin} onChange={setSkin} />
    </SheetForm>
  );
}

type CardSkinFieldProps = { value: CardSkin; onChange: (skin: CardSkin) => void };

/** The skins as small cards, by bank. */
function CardSkinField({ value, onChange }: CardSkinFieldProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const nameOf = useCardName();

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-medium">{t('cardForm.skin')}</legend>
      {cardSkinGroups.map(({ bank, skins }) => (
        <div key={bank} className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">{bank ?? t('cardForm.otherSkins')}</p>
          <div className="grid grid-cols-3 gap-2">
            {skins.map((skin) => (
              <label
                key={skin}
                className="cursor-pointer rounded-lg p-0.5 has-checked:ring-2 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  name={`${id}-skin`}
                  className="sr-only"
                  aria-label={nameOf(skin)}
                  checked={skin === value}
                  onChange={() => {
                    onChange(skin);
                  }}
                />
                <div aria-hidden>
                  <BankCard skin={skin} holderName="" lastDigits="" />
                </div>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
