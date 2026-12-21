import { UserIdentity } from '@javel/auth-feature';
import {
  isProductLabelTaken,
  useDeleteGroceryProduct,
  useUpdateGroceryProduct,
} from '@javel/groceries-data';
import {
  PRODUCT_LABEL_MAX_LENGTH,
  PRODUCT_NOTES_MAX_LENGTH,
  PRODUCT_PRICE_DIGITS,
  PRODUCT_QUANTITY_DIGITS,
  PRODUCT_UNIT_MAX_LENGTH,
  productLabelSchema,
  updateGroceryProductBodySchema,
  type GroceryProduct,
} from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { Field, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { Textarea } from '@javel/shared-ui/components/textarea';
import { TALL_DRAWER_CLASS } from '@javel/shared-ui/lib/tall-drawer';
import { formatDecimal, parseDecimal, sanitizeDecimal } from '@javel/shared-utils/decimal';
import { useForm } from '@tanstack/react-form';
import { Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';

import { UnitPresets } from './unit-presets.tsx';

export type EditProductDrawerProps = {
  groceryListId: string;
  product: GroceryProduct;
  /** Only shows the product: its user is a guest of the list. */
  readOnly: boolean;
  /** Shows who put the product in the list. */
  showAuthor: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Drawer changing the name and details of a product, all saved at once by the button at its
 * top; closing it otherwise drops the changes. Its last button deletes the product for good.
 * Guests of a list only read it.
 */
export function EditProductDrawer({
  groceryListId,
  product,
  readOnly,
  showAuthor,
  open,
  onOpenChange,
}: EditProductDrawerProps) {
  const { t } = useTranslation('groceries');
  const deleteProduct = useDeleteGroceryProduct(groceryListId);
  const [deleting, setDeleting] = useState(false);

  const confirmDeletion = () => {
    // The product leaves the list at once, and comes back if the API refuses.
    setDeleting(false);
    onOpenChange(false);
    deleteProduct.mutate(product.id, {
      onError: () => {
        toast.error(t('product.deleteFailed'));
      },
    });
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        showCloseButton={false}
        drawerClassName={TALL_DRAWER_CLASS}
        dialogClassName="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0"
      >
        {/* Mounted only while open, so every opening starts from the saved product. */}
        <ProductForm
          groceryListId={groceryListId}
          product={product}
          readOnly={readOnly}
          showAuthor={showAuthor}
          onClose={() => {
            onOpenChange(false);
          }}
          onDelete={() => {
            setDeleting(true);
          }}
        />
        <ConfirmDeleteDialog
          title={t('product.deleteTitle', { label: product.label })}
          description={t('product.deleteDescription')}
          open={deleting}
          onOpenChange={setDeleting}
          onConfirm={confirmDeletion}
        />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type ProductFormProps = {
  groceryListId: string;
  product: GroceryProduct;
  readOnly: boolean;
  showAuthor: boolean;
  /** Closes the drawer, once the product is saved or when there is nothing to save. */
  onClose: () => void;
  onDelete: () => void;
};

function ProductForm({
  groceryListId,
  product,
  readOnly,
  showAuthor,
  onClose,
  onDelete,
}: ProductFormProps) {
  const { t, i18n } = useTranslation('groceries');
  const update = useUpdateGroceryProduct(groceryListId);
  const id = useId();
  const errorId = `${id}-error`;
  const [unitFocused, setUnitFocused] = useState(false);

  const form = useForm({
    defaultValues: {
      label: product.label,
      quantity: formatDecimal(product.quantity, i18n.language),
      unit: product.unit ?? '',
      notes: product.notes ?? '',
      price: formatDecimal(product.price, i18n.language),
    },
    onSubmit: async ({ value }) => {
      try {
        await update.mutateAsync({
          productId: product.id,
          changes: updateGroceryProductBodySchema.parse({
            ...value,
            quantity: parseDecimal(value.quantity),
            price: parseDecimal(value.price),
          }),
        });
      } catch {
        // The mutation keeps the error, shown in the form.
        return;
      }
      onClose();
    },
  });

  const labelTaken = update.isError && isProductLabelTaken(update.error);
  const labelError = (label: string) => {
    if (labelTaken) {
      return t('product.errors.taken');
    }
    return label.trim() === ''
      ? t('product.errors.required')
      : t('product.errors.tooLong', { max: PRODUCT_LABEL_MAX_LENGTH });
  };

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
        <ResponsiveDialogHeader className="min-w-0 p-0">
          <ResponsiveDialogTitle>
            {readOnly ? t('product.readTitle') : t('product.title')}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="sr-only">
            {t('product.description')}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {readOnly ? (
          <Button type="button" variant="ghost" size="lg" onClick={onClose}>
            {t('product.close')}
          </Button>
        ) : (
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" variant="ghost" size="lg" disabled={isSubmitting}>
                {t('product.save')}
              </Button>
            )}
          </form.Subscribe>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pt-2">
        {showAuthor && product.addedBy !== null && (
          <UserIdentity user={product.addedBy} description={t('product.addedBy')} />
        )}
        <form.Field name="label" validators={{ onChange: productLabelSchema }}>
          {(field) => {
            const invalid = labelTaken || !field.state.meta.isValid;
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={`${id}-label`}>{t('product.nameLabel')}</FieldLabel>
                <Input
                  id={`${id}-label`}
                  value={field.state.value}
                  readOnly={readOnly}
                  autoComplete="off"
                  className="h-10"
                  aria-invalid={invalid}
                  aria-describedby={invalid ? errorId : undefined}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    update.reset();
                    field.handleChange(event.target.value);
                  }}
                />
                {invalid && <FieldError id={errorId}>{labelError(field.state.value)}</FieldError>}
              </Field>
            );
          }}
        </form.Field>

        <div className="grid grid-cols-2 gap-3">
          <form.Field name="quantity">
            {(field) => (
              <Field>
                <FieldLabel htmlFor={`${id}-quantity`}>{t('product.quantityLabel')}</FieldLabel>
                <Input
                  id={`${id}-quantity`}
                  inputMode="decimal"
                  value={field.state.value}
                  readOnly={readOnly}
                  autoComplete="off"
                  className="h-10"
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(
                      sanitizeDecimal(event.target.value, PRODUCT_QUANTITY_DIGITS),
                    );
                  }}
                />
              </Field>
            )}
          </form.Field>
          <form.Field name="unit">
            {(field) => (
              <Field>
                <FieldLabel htmlFor={`${id}-unit`}>{t('product.unitLabel')}</FieldLabel>
                <Input
                  id={`${id}-unit`}
                  value={field.state.value}
                  readOnly={readOnly}
                  maxLength={PRODUCT_UNIT_MAX_LENGTH}
                  autoComplete="off"
                  autoCapitalize="none"
                  className="h-10"
                  onFocus={() => {
                    setUnitFocused(true);
                  }}
                  onBlur={() => {
                    setUnitFocused(false);
                    field.handleBlur();
                  }}
                  onChange={(event) => {
                    field.handleChange(event.target.value);
                  }}
                />
              </Field>
            )}
          </form.Field>
        </div>

        <form.Field name="notes">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={`${id}-notes`}>{t('product.notesLabel')}</FieldLabel>
              <Textarea
                id={`${id}-notes`}
                value={field.state.value}
                readOnly={readOnly}
                maxLength={PRODUCT_NOTES_MAX_LENGTH}
                placeholder={readOnly ? undefined : t('product.notesPlaceholder')}
                // Three lines at least; it grows with its content.
                className="min-h-23 shrink-0"
                onBlur={field.handleBlur}
                onChange={(event) => {
                  field.handleChange(event.target.value);
                }}
              />
            </Field>
          )}
        </form.Field>

        <div className="grid grid-cols-2 gap-3">
          <form.Field name="price">
            {(field) => (
              <Field>
                <FieldLabel htmlFor={`${id}-price`}>{t('product.priceLabel')}</FieldLabel>
                <Input
                  id={`${id}-price`}
                  inputMode="decimal"
                  value={field.state.value}
                  readOnly={readOnly}
                  autoComplete="off"
                  className="h-10"
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(sanitizeDecimal(event.target.value, PRODUCT_PRICE_DIGITS));
                  }}
                />
              </Field>
            )}
          </form.Field>
          <form.Subscribe
            selector={(state) => [state.values.price, state.values.quantity] as const}
          >
            {([price, quantity]) => (
              <TotalPrice price={parseDecimal(price)} quantity={parseDecimal(quantity)} />
            )}
          </form.Subscribe>
        </div>

        {update.isError && !labelTaken && (
          <p role="alert" className="text-sm text-destructive">
            {t('product.saveFailed')}
          </p>
        )}

        {/* At the very bottom of the drawer, apart from the fields. */}
        {!readOnly && (
          <div className="mt-auto pt-2 pb-[env(safe-area-inset-bottom)]">
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="w-full"
              onClick={onDelete}
            >
              <Trash2Icon aria-hidden />
              {t('product.delete')}
            </Button>
          </div>
        )}
      </div>

      {/* Last in the drawer, whose bottom follows the phone's keyboard: right above it. */}
      {unitFocused && !readOnly && (
        <form.Subscribe selector={(state) => state.values.unit}>
          {(unit) => (
            <UnitPresets
              unit={unit}
              onSelect={(preset) => {
                form.setFieldValue('unit', preset);
              }}
            />
          )}
        </form.Subscribe>
      )}
    </form>
  );
}

/** Price of the whole quantity; of a single unit when no quantity is given. */
function TotalPrice({ price, quantity }: { price: number | null; quantity: number | null }) {
  const { t, i18n } = useTranslation('groceries');
  const euros = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });

  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      <span className="leading-snug font-medium">{t('product.total')}</span>
      <output className="flex h-10 items-center truncate text-base tabular-nums">
        {price === null ? t('product.noTotal') : euros.format(price * (quantity ?? 1))}
      </output>
    </div>
  );
}
