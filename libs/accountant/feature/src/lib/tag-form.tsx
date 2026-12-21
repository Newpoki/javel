import { useCreateTag, useTags, useUpdateTag } from '@javel/accountant-data';
import {
  findTagByName,
  TAG_NAME_MAX_LENGTH,
  tagBodySchema,
  type Tag,
  type TagBody,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card } from '@javel/shared-ui/components/card';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useId, useState } from 'react';

import { TagColorField } from './tag-color-field.tsx';
import { TransactionSummary } from './transaction-summary.tsx';

/** Of the expense showing what the tag looks like, in cents. */
const PREVIEW_AMOUNT = 7556;

export function NewTagForm({ accountId, onDone }: { accountId: string; onDone: () => void }) {
  const createTag = useCreateTag(accountId);

  return <TagFields accountId={accountId} onSave={createTag.mutateAsync} onDone={onDone} />;
}

export type EditTagFormProps = { accountId: string; tag: Tag; onDone: () => void };

export function EditTagForm({ accountId, tag, onDone }: EditTagFormProps) {
  const updateTag = useUpdateTag(accountId, tag.id);

  return (
    <TagFields accountId={accountId} tag={tag} onSave={updateTag.mutateAsync} onDone={onDone} />
  );
}

type TagFieldsProps = {
  /** The account the tag belongs to. */
  accountId: string;
  /** The tag to change; a new one without it. */
  tag?: Tag;
  onSave: (body: TagBody) => Promise<unknown>;
  onDone: () => void;
};

function TagFields({ accountId, tag, onSave, onDone }: TagFieldsProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const tags = useTags(accountId);
  const [name, setName] = useState(tag?.name ?? '');
  const [color, setColor] = useState<string>(tag?.color ?? 'BLUE');
  const [isSaving, setIsSaving] = useState(false);
  const isTaken =
    findTagByName(
      tags.filter((other) => other.id !== tag?.id),
      name,
    ) !== undefined;
  const body = tagBodySchema.safeParse({ name, color });
  const canSave = body.success && !isTaken && !isSaving;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    try {
      await onSave(body.data);
    } catch {
      toast.error(t('tagForm.failed'));
      setIsSaving(false);
      return;
    }
    onDone();
  };

  return (
    <SheetForm
      title={t(tag === undefined ? 'tagForm.addTitle' : 'tagForm.editTitle')}
      description={t('tagForm.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t(tag === undefined ? 'tagForm.create' : 'tagForm.save')}
        </Button>
      }
    >
      <Field>
        <FieldLabel htmlFor={id}>{t('tagForm.name')}</FieldLabel>
        <Input
          id={id}
          className="h-10"
          autoComplete="off"
          maxLength={TAG_NAME_MAX_LENGTH}
          placeholder={t('tagForm.namePlaceholder')}
          value={name}
          aria-invalid={isTaken}
          aria-describedby={isTaken ? `${id}-taken` : undefined}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        {isTaken && <FieldDescription id={`${id}-taken`}>{t('tagForm.taken')}</FieldDescription>}
      </Field>
      <TagColorField value={color} onChange={setColor} />
      <figure aria-labelledby={`${id}-preview`} className="flex flex-col gap-2">
        <figcaption id={`${id}-preview`} className="text-sm font-medium">
          {t('tagForm.preview')}
        </figcaption>
        <Card className="gap-0 py-0">
          <TransactionSummary
            transaction={{
              kind: 'EXPENSE',
              label: t('transactionForm.expensePlaceholder'),
              amount: PREVIEW_AMOUNT,
              tags: [{ name: name.trim() || t('tagForm.namePlaceholder'), color }],
            }}
          />
        </Card>
      </figure>
    </SheetForm>
  );
}
