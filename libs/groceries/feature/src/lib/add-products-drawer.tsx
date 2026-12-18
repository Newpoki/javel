import { useDeleteGroceryProduct, useSaveGroceryProducts } from '@javel/groceries-data';
import {
  normalizeProductLabel,
  productLabelKey,
  productSearchKey,
  type GroceryListDetail,
} from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { Input } from '@javel/shared-ui/components/input';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { CheckIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';

import { ProductRow } from './product-row.tsx';

/** A product of the list, saved or not yet, identified by its label key. */
type Candidate = {
  key: string;
  label: string;
};

const labelsOf = (products: Candidate[]) => products.map(({ label }) => label);

export type AddProductsDrawerProps = {
  list: GroceryListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Full-screen drawer adding products to a list, typed in the search field, and
 * checking or unchecking those it has, as the list itself does: a product is
 * unchecked while it is to buy, checked once in the cart. Changes stay local
 * until "Done" saves them all at once, which closes it; a bin deletes a product
 * for good at once. Dragging the drawer down drops the changes, as do Escape and
 * a click outside on wider screens, where it is a dialog.
 */
export function AddProductsDrawer({ list, open, onOpenChange }: AddProductsDrawerProps) {
  const { t } = useTranslation('groceries');
  const search = useRef<HTMLInputElement>(null);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        showCloseButton={false}
        dismissibleDrawer={false}
        // Once the drawer has slid in: the keyboard would otherwise open over it.
        initialFocus={search}
        drawerClassName="h-dvh data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-none data-[vaul-drawer-direction=bottom]:rounded-none"
        dialogClassName="flex h-[min(44rem,85dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <ResponsiveDialogHeader className="sr-only">
          <ResponsiveDialogTitle>{t('add.title')}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t('add.description')}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {/* Mounted only while open, so every opening starts from the saved list. */}
        <ProductPicker
          list={list}
          search={search}
          onSaved={() => {
            onOpenChange(false);
          }}
        />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type ProductPickerProps = {
  list: GroceryListDetail;
  /** The search field, focused once the drawer is open and after adding a product. */
  search: RefObject<HTMLInputElement | null>;
  onSaved: () => void;
};

function ProductPicker({ list, search, onSaved }: ProductPickerProps) {
  const { t } = useTranslation('groceries');
  const save = useSaveGroceryProducts(list.id);
  const deleteProduct = useDeleteGroceryProduct(list.id);
  // Products already saved, which a bin deletes through the API.
  const [productIds] = useState(
    () => new Map(list.products.map(({ id, label }) => [productLabelKey(label), id])),
  );
  /** Keys of the products in the cart when the drawer opened. */
  const [inCart] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        list.products
          .filter((product) => product.inList && product.checked)
          .map(({ label }) => productLabelKey(label)),
      ),
  );
  const [candidates, setCandidates] = useState<Candidate[]>(() =>
    list.products.map(({ label }) => ({ key: productLabelKey(label), label })),
  );
  /**
   * Keys of the checked products. Those taken out of the list by earlier versions count as
   * checked: they are not to buy either, and saving puts them in the cart.
   */
  const [checked, setChecked] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        list.products
          .filter((product) => product.checked || !product.inList)
          .map(({ label }) => productLabelKey(label)),
      ),
  );
  const [query, setQuery] = useState('');

  const typed = normalizeProductLabel(query);
  const searchKey = productSearchKey(typed);
  const matches = candidates.filter((candidate) =>
    productSearchKey(candidate.label).includes(searchKey),
  );
  const exactMatch = candidates.find((candidate) => candidate.key === productLabelKey(typed));
  const suggestion = typed !== '' && exactMatch === undefined ? typed : undefined;

  const uncheck = (key: string) => {
    setChecked((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  };
  const toggle = (key: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  };
  const remove = (candidate: Candidate) => {
    const previous = candidates;
    setCandidates((current) => current.filter(({ key }) => key !== candidate.key));
    const productId = productIds.get(candidate.key);
    if (productId === undefined) {
      return;
    }
    deleteProduct.mutate(productId, {
      onError: () => {
        setCandidates(previous);
        toast.error(t('product.deleteFailed'));
      },
    });
  };
  const addSuggestion = (label: string) => {
    const key = productLabelKey(label);
    setCandidates((current) => [{ key, label }, ...current]);
    // It may have been checked, then deleted.
    uncheck(key);
    setQuery('');
  };

  const done = () => {
    const selection = {
      labels: labelsOf(candidates),
      // Only what changed, so that products checked meanwhile by someone else stay so.
      check: labelsOf(candidates.filter(({ key }) => checked.has(key) && !inCart.has(key))),
      uncheck: labelsOf(candidates.filter(({ key }) => !checked.has(key) && inCart.has(key))),
    };
    save.mutate(selection, {
      onSuccess: () => {
        toast.success(t('add.saved'));
        onSaved();
      },
      onError: () => {
        toast.error(t('add.failed'));
      },
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b p-4">
        <Input
          ref={search}
          type="search"
          value={query}
          aria-label={t('add.searchLabel')}
          placeholder={t('add.searchPlaceholder')}
          autoComplete="off"
          className="h-10 text-base"
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') {
              return;
            }
            event.preventDefault();
            if (suggestion !== undefined) {
              addSuggestion(suggestion);
            } else if (exactMatch !== undefined) {
              uncheck(exactMatch.key);
              setQuery('');
            }
          }}
        />
      </div>

      <ul className="flex-1 overflow-y-auto px-2 pt-2 pb-28">
        {suggestion !== undefined && (
          <li>
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-md px-2 py-3 text-left hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => {
                addSuggestion(suggestion);
                // As with Enter, the next product can be typed at once.
                search.current?.focus();
              }}
            >
              <PlusIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 break-words">
                {t('add.suggestion', { label: suggestion })}
              </span>
            </button>
          </li>
        )}
        {matches.map((candidate) => (
          <li key={candidate.key} className="flex items-center gap-1">
            <ProductRow
              label={candidate.label}
              checked={checked.has(candidate.key)}
              onToggle={() => {
                toggle(candidate.key);
              }}
            />
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
              aria-label={t('product.delete', { label: candidate.label })}
              onClick={() => {
                remove(candidate);
              }}
            >
              <Trash2Icon aria-hidden />
            </Button>
          </li>
        ))}
        {candidates.length === 0 && suggestion === undefined && (
          <li className="px-2 py-6 text-center text-muted-foreground">{t('add.hint')}</li>
        )}
      </ul>

      <FloatingActionButton className="px-5" disabled={save.isPending} onClick={done}>
        <CheckIcon aria-hidden />
        {t('add.done')}
      </FloatingActionButton>
    </div>
  );
}
