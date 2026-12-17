import {
  useDeleteGroceryProduct,
  useGroceryList,
  useSetProductChecked,
} from '@javel/groceries-data';
import { getRouteApi, Link } from '@javel/groceries-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@javel/shared-ui/components/collapsible';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { toast } from '@javel/shared-ui/components/sonner';
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  PartyPopperIcon,
  PlusIcon,
  ShoppingCartIcon,
} from 'lucide-react';
import { useState } from 'react';

import { AddProductsDrawer } from './add-products-drawer.tsx';
import { GroceryListMenu } from './grocery-list-menu.tsx';
import { ProductRow } from './product-row.tsx';

const route = getRouteApi('/_authenticated/$groceryListId');

/**
 * A grocery list: the products still to buy (or a "done" message once they are
 * all in the cart), then, folded away, those already in the cart. Tapping a product moves it
 * from one part to the other, its bin deletes it for good; the floating button opens the
 * drawer adding products.
 */
export function GroceryListPage() {
  const { t } = useTranslation('groceries');
  const { groceryListId } = route.useParams();
  const list = useGroceryList(groceryListId);
  const setChecked = useSetProductChecked(groceryListId);
  const deleteProduct = useDeleteGroceryProduct(groceryListId);
  const [adding, setAdding] = useState(false);

  const products = list.products.filter((product) => product.inList);
  const toBuy = products.filter((product) => !product.checked);
  const inCart = products.filter((product) => product.checked);

  const toggle = (productId: string, checked: boolean) => {
    setChecked.mutate(
      { productId, checked },
      {
        onError: () => {
          toast.error(t('list.checkFailed'));
        },
      },
    );
  };

  const remove = (productId: string) => {
    deleteProduct.mutate(productId, {
      onError: () => {
        toast.error(t('product.deleteFailed'));
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/" aria-label={t('list.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{list.name}</h1>
        <GroceryListMenu
          list={list}
          hasUnchecked={toBuy.length > 0}
          hasChecked={inCart.length > 0}
        />
      </div>

      {products.length === 0 ? (
        <Card className="items-center text-center">
          <ShoppingCartIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('list.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('list.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : toBuy.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <PartyPopperIcon className="size-10 text-primary" aria-hidden />
          <h2 className="text-lg font-semibold">{t('list.done.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('list.done.description')}</p>
        </div>
      ) : (
        <ul className="flex flex-col">
          {toBuy.map((product) => (
            <li key={product.id}>
              <ProductRow
                product={product}
                onToggle={() => {
                  toggle(product.id, true);
                }}
                onDelete={() => {
                  remove(product.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {inCart.length > 0 && (
        <Collapsible className="flex flex-col gap-1 border-t pt-4">
          <CollapsibleTrigger className="group flex items-center gap-2 self-start rounded-md px-2 py-1 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <ChevronDownIcon
              className="size-4 -rotate-90 transition-transform group-data-[state=open]:rotate-0"
              aria-hidden
            />
            {t('list.showChecked', { count: inCart.length })}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="flex flex-col">
              {inCart.map((product) => (
                <li key={product.id}>
                  <ProductRow
                    product={product}
                    onToggle={() => {
                      toggle(product.id, false);
                    }}
                    onDelete={() => {
                      remove(product.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}

      <FloatingActionButton
        aria-label={t('list.addProducts')}
        onClick={() => {
          setAdding(true);
        }}
      >
        <PlusIcon aria-hidden />
      </FloatingActionButton>
      <AddProductsDrawer list={list} open={adding} onOpenChange={setAdding} />
    </div>
  );
}
