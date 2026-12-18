import { useCreateGroceryList } from '@javel/groceries-data';
import { Link, useNavigate } from '@javel/groceries-router';
import { createGroceryListBodySchema, GROCERY_LIST_NAME_MAX_LENGTH } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Field, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { useForm } from '@tanstack/react-form';
import { ArrowLeftIcon } from 'lucide-react';
import { useId } from 'react';

/** Creates a grocery list from its name, then opens it. */
export function NewGroceryListPage() {
  const { t } = useTranslation('groceries');
  const navigate = useNavigate();
  const createList = useCreateGroceryList();
  const errorId = useId();

  const form = useForm({
    defaultValues: { name: '' },
    validators: { onChange: createGroceryListBodySchema },
    onSubmit: async ({ value }) => {
      try {
        const list = await createList.mutateAsync(createGroceryListBodySchema.parse(value));
        await navigate({ to: '/$groceryListId', params: { groceryListId: list.id } });
      } catch {
        // The mutation keeps the error, shown below the form.
      }
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/" aria-label={t('new.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold">{t('new.title')}</h1>
      </div>
      <form
        noValidate
        className="flex flex-col gap-6"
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
                <FieldLabel htmlFor={field.name}>{t('new.nameLabel')}</FieldLabel>
                <Input
                  id={field.name}
                  name={field.name}
                  value={field.state.value}
                  placeholder={t('new.namePlaceholder')}
                  autoComplete="off"
                  // The name is the only thing to fill in: let the user type at once.
                  autoFocus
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

        {createList.isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('new.failed')}
          </p>
        )}

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {t('new.submit')}
            </Button>
          )}
        </form.Subscribe>
      </form>
    </div>
  );
}
