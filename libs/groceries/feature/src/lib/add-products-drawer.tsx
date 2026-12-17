import { useDeleteGroceryProduct, useSaveGroceryProducts } from '@javel/groceries-data';
import {
  normalizeProductLabel,
  productLabelKey,
  productSearchKey,
  type GroceryListDetail,
} from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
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
import { cn } from '@javel/shared-utils';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';

import { DeleteProductButton } from './product-row.tsx';

/** A product that can be put in the list, identified by its label key. */
type Candidate = {
  key: string;
  label: string;
};

export type AddProductsDrawerProps = {
  list: GroceryListDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Full-screen drawer choosing the products of a list among those it ever had,
 * or new ones typed in the search field. Choices stay local until "Done"
 * saves them all at once, which closes it; a bin deletes a product for good at
 * once. Only "Done" closes it, or dragging the drawer down, which drops the choices.
 */
export function AddProductsDrawer({ list, open, onOpenChange }: AddProductsDrawerProps) {
  const { t } = useTranslation('groceries');
  const search = useRef<HTMLInputElement>(null);

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        showCloseButton={false}
        dismissible={false}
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
  const [candidates, setCandidates] = useState<Candidate[]>(() =>
    list.products.map(({ label }) => ({ key: productLabelKey(label), label })),
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        list.products
          .filter((product) => product.inList)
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

  const select = (key: string) => {
    setSelected((current) => new Set(current).add(key));
  };
  const remove = (candidate: Candidate) => {
    const previous = { candidates, selected };
    setCandidates((current) => current.filter(({ key }) => key !== candidate.key));
    setSelected((current) => {
      const next = new Set(current);
      next.delete(candidate.key);
      return next;
    });
    const productId = productIds.get(candidate.key);
    if (productId === undefined) {
      return;
    }
    deleteProduct.mutate(productId, {
      onError: () => {
        setCandidates(previous.candidates);
        setSelected(previous.selected);
        toast.error(t('product.deleteFailed'));
      },
    });
  };
  const addSuggestion = (label: string) => {
    const key = productLabelKey(label);
    setCandidates((current) => [{ key, label }, ...current]);
    select(key);
    setQuery('');
  };

  const done = () => {
    const labels = candidates
      .filter((candidate) => selected.has(candidate.key))
      .map((candidate) => candidate.label);
    save.mutate(labels, {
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
              select(exactMatch.key);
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
              className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => {
                addSuggestion(suggestion);
                // As with Enter, the next product can be typed at once.
                search.current?.focus();
              }}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed text-muted-foreground">
                <PlusIcon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 break-words">
                {t('add.suggestion', { label: suggestion })}
              </span>
            </button>
          </li>
        )}
        {matches.map((candidate) => {
          const isSelected = selected.has(candidate.key);
          return (
            <li key={candidate.key} className="flex items-center gap-1">
              <button
                type="button"
                aria-pressed={isSelected}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={() => {
                  select(candidate.key);
                }}
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full transition-[background-color,color,rotate] duration-200',
                    isSelected
                      ? 'rotate-45 bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  <PlusIcon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 break-words">{candidate.label}</span>
              </button>
              {isSelected && (
                <DeleteProductButton
                  label={candidate.label}
                  onClick={() => {
                    remove(candidate);
                  }}
                />
              )}
            </li>
          );
        })}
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
