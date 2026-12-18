import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { createFormHook } from '@tanstack/react-form';

import { SelectField, SwitchField, TextField } from './fields.tsx';
import { fieldContext, formContext } from './form-context.ts';
import { ImageField } from './image-field.tsx';
import { RichTextField } from './rich-text-field.tsx';

/** `useForm` with the fields of the admin panel. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, SelectField, SwitchField, ImageField, RichTextField },
  formComponents: {},
});

export type SubmitBarProps = {
  isSubmitting: boolean;
  /** Whether the user tried to save a form with errors, which may be out of sight. */
  hasErrors: boolean;
};

/** The save button, at the end of a form. */
export function SubmitBar({ isSubmitting, hasErrors }: SubmitBarProps) {
  const { t } = useTranslation('portfolioAdmin');

  return (
    <div className="flex flex-wrap items-center justify-end gap-4">
      {hasErrors && (
        <p role="alert" className="text-sm text-destructive">
          {t('form.invalid')}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {t('actions.save')}
      </Button>
    </div>
  );
}
