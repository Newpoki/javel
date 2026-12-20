import { useCreateTag, useTags, useUpdateTag } from '@javel/accountant-data';
import {
  findTagByName,
  TAG_COLORS,
  TAG_NAME_MAX_LENGTH,
  tagBodySchema,
  type Tag,
  type TagBody,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { cn } from '@javel/shared-utils';
import { CheckIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { TAG_CLASSES } from './tag-chip.tsx';

export function NewTagForm({ onDone }: { onDone: () => void }) {
  const createTag = useCreateTag();

  return <TagFields onSave={createTag.mutateAsync} onDone={onDone} />;
}

export function EditTagForm({ tag, onDone }: { tag: Tag; onDone: () => void }) {
  const updateTag = useUpdateTag(tag.id);

  return <TagFields tag={tag} onSave={updateTag.mutateAsync} onDone={onDone} />;
}

type TagFieldsProps = {
  /** The tag to change; a new one without it. */
  tag?: Tag;
  onSave: (body: TagBody) => Promise<unknown>;
  onDone: () => void;
};

function TagFields({ tag, onSave, onDone }: TagFieldsProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const tags = useTags();
  const [name, setName] = useState(tag?.name ?? '');
  const [color, setColor] = useState(tag?.color ?? 'BLUE');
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
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t('tagForm.color')}</legend>
        <div className="flex flex-wrap gap-2">
          {TAG_COLORS.map((option) => (
            <label
              key={option}
              className={cn(
                'flex size-9 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-background has-checked:ring-2 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring',
                TAG_CLASSES[option],
              )}
            >
              <input
                type="radio"
                name={`${id}-color`}
                className="sr-only"
                aria-label={t(`tagForm.colors.${option}`)}
                checked={option === color}
                onChange={() => {
                  setColor(option);
                }}
              />
              {option === color && <CheckIcon className="size-5" aria-hidden />}
            </label>
          ))}
        </div>
      </fieldset>
    </SheetForm>
  );
}
