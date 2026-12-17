import { useRenameGroceryList } from '@javel/groceries-data';
import { GROCERY_LIST_NAME_MAX_LENGTH, renameGroceryListBodySchema } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { useForm } from '@tanstack/react-form';
import { useId } from 'react';

/** The list to rename, as both the lists and a list's page know it. */
type RenamedList = { id: string; name: string };

export type RenameGroceryListDrawerProps = {
  list: RenamedList;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Drawer from the bottom of the screen renaming a grocery list. */
export function RenameGroceryListDrawer({
  list,
  open,
  onOpenChange,
}: RenameGroceryListDrawerProps) {
  const { t } = useTranslation('groceries');

  return (
    // Focuses the first field on opening: the name, ready to edit.
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} autoFocus>
      <ResponsiveDialogContent dialogClassName="gap-0 p-0">
        <div className="mx-auto flex w-full max-w-md flex-col">
          <ResponsiveDialogHeader className="p-4">
            <ResponsiveDialogTitle>{t('rename.title')}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          {/* Mounted only while open, so every opening starts from the current name. */}
          <RenameForm
            list={list}
            onRenamed={() => {
              onOpenChange(false);
            }}
          />
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function RenameForm({ list, onRenamed }: { list: RenamedList; onRenamed: () => void }) {
  const { t } = useTranslation('groceries');
  const rename = useRenameGroceryList(list.id);
  const errorId = useId();

  const form = useForm({
    defaultValues: { name: list.name },
    validators: { onChange: renameGroceryListBodySchema },
    onSubmit: async ({ value }) => {
      try {
        await rename.mutateAsync(renameGroceryListBodySchema.parse(value).name);
      } catch {
        // The mutation keeps the error, shown below the field.
        return;
      }
      toast.success(t('rename.saved'));
      onRenamed();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4 p-4 pt-0"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => {
          const invalid =
            (field.state.meta.isTouched || form.state.submissionAttempts > 0) &&
            !field.state.meta.isValid;
          return (
            <Field data-invalid={invalid}>
              <FieldLabel htmlFor={field.name} className="sr-only">
                {t('rename.nameLabel')}
              </FieldLabel>
              <Input
                id={field.name}
                name={field.name}
                value={field.state.value}
                autoComplete="off"
                aria-invalid={invalid}
                aria-describedby={invalid ? errorId : undefined}
                onBlur={field.handleBlur}
                onChange={(event) => {
                  field.handleChange(event.target.value);
                }}
              />
              {invalid && (
                <FieldError id={errorId}>
                  {field.state.value.trim() === ''
                    ? t('new.errors.required')
                    : t('new.errors.tooLong', { max: GROCERY_LIST_NAME_MAX_LENGTH })}
                </FieldError>
              )}
            </Field>
          );
        }}
      </form.Field>

      {rename.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('rename.failed')}
        </p>
      )}

      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {t('rename.save')}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
