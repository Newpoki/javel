import {
  useGroceryList,
  useGroceryListEvents,
  useIsGroceryListGone,
  useSetProductChecked,
} from '@javel/groceries-data';
import { getRouteApi, Link, useNavigate } from '@javel/groceries-router';
import type { GroceryProduct } from '@javel/groceries-utils';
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
import { ArrowLeftIcon, ChevronDownIcon, PlusIcon, ShoppingCartIcon } from 'lucide-react';
import {
  AnimatePresence,
  domMax,
  LayoutGroup,
  LazyMotion,
  MotionConfig,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useRef, useState } from 'react';

import { AddProductsDrawer } from './add-products-drawer.tsx';
import { EditProductDrawer } from './edit-product-drawer.tsx';
import { GroceryListMenu } from './grocery-list-menu.tsx';
import { ListDone } from './list-done.tsx';
import { ListProgressBar } from './list-progress-bar.tsx';
import { MovingProductRow, type RowDeparture } from './moving-product-row.tsx';
import { PINNED_BAR_CLASS } from './pinned-bar-class.ts';
import { ShareListButton } from './share-list-button.tsx';
import { useSettlingProducts } from './use-settling-products.ts';

/** Movement of the products between the parts of the list. */
const MOVE: Transition = { type: 'spring', visualDuration: 0.35, bounce: 0.15 };

const route = getRouteApi('/_authenticated/$groceryListId');

/**
 * A grocery list: the products still to buy (or a "done" message once they are
 * all in the cart), then, folded away, those already in the cart. Tapping the icon of a product
 * checks or unchecks it at once, then, after a short while, moves it from one part to the other;
 * tapping its name opens the drawer editing or deleting it. The floating button opens the
 * drawer adding products. A shared list follows what others do to it. A bar that never scrolls away shows how much is left to buy.
 */
export function GroceryListPage() {
  const { t } = useTranslation('groceries');
  const { groceryListId } = route.useParams();
  const list = useGroceryList(groceryListId);
  const setChecked = useSetProductChecked(groceryListId);
  const navigate = useNavigate();
  const isGuest = list.role === 'guest';
  useGroceryListEvents(list.shared);
  const gone = useIsGroceryListGone(groceryListId);
  useEffect(() => {
    if (gone) {
      toast.info(t('list.gone'));
      void navigate({ to: '/' });
    }
  }, [gone, navigate, t]);
  const reducedMotion = useReducedMotion() === true;
  const [cartOpen, setCartOpen] = useState(false);
  const cart = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  /** The product last opened, kept while its drawer closes. */
  const [edited, setEdited] = useState<GroceryProduct>();
  const [editing, setEditing] = useState(false);

  const products = list.products.filter((product) => product.inList);
  const checkedCount = products.filter((product) => product.checked).length;
  // Where the products are shown, which follows their state with a delay.
  const { hold, isPlacedAsChecked } = useSettlingProducts();
  const toBuy = products.filter((product) => !isPlacedAsChecked(product));
  const inCart = products.filter(isPlacedAsChecked);

  /** Whether products were left to buy since the page opened: emptying the list is an event. */
  const [hadToBuy, setHadToBuy] = useState(toBuy.length > 0);
  if (toBuy.length > 0 && !hadToBuy) {
    setHadToBuy(true);
  }

  const toggle = ({ id: productId, checked }: GroceryProduct) => {
    hold(productId, checked);
    setChecked.mutate(
      { productId, checked: !checked },
      {
        onError: () => {
          toast.error(t('list.checkFailed'));
        },
      },
    );
  };

  const edit = (product: GroceryProduct) => {
    setEdited(product);
    setEditing(true);
  };

  // Products going to the folded part fly to its title; otherwise they show up where they go.
  const departure: RowDeparture = {
    moved: new Set(inCart.map(({ id }) => id)),
    foldedPart: cartOpen || reducedMotion ? undefined : cart,
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      {products.length > 0 && (
        <ListProgressBar
          className={PINNED_BAR_CLASS}
          checked={checkedCount}
          total={products.length}
        />
      )}
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/" aria-label={t('list.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{list.name}</h1>
        {!isGuest && <ShareListButton list={list} />}
        <GroceryListMenu
          list={list}
          hasUnchecked={checkedCount < products.length}
          hasChecked={checkedCount > 0}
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
      ) : (
        <LazyMotion features={domMax} strict>
          <MotionConfig reducedMotion="user" transition={MOVE}>
            <LayoutGroup>
              <div className="flex flex-col">
                {/* Always there, so that the last product to buy can be seen leaving. */}
                <ul className="relative flex flex-col empty:hidden">
                  <AnimatePresence mode="popLayout" custom={departure}>
                    {toBuy.map((product) => (
                      <MovingProductRow
                        key={product.id}
                        productId={product.id}
                        label={product.label}
                        checked={product.checked}
                        readOnly={isGuest}
                        onToggle={() => {
                          toggle(product);
                        }}
                        onOpen={() => {
                          edit(product);
                        }}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
                {toBuy.length === 0 && <ListDone celebrate={hadToBuy} />}
              </div>

              {/* Always there, for the first product put in the cart to know where to go. */}
              <m.div ref={cart} layout="position">
                {inCart.length > 0 && (
                  <Collapsible
                    className="flex flex-col gap-1 border-t pt-4"
                    open={cartOpen}
                    onOpenChange={setCartOpen}
                  >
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
                          <MovingProductRow
                            key={product.id}
                            productId={product.id}
                            label={product.label}
                            checked={product.checked}
                            readOnly={isGuest}
                            onToggle={() => {
                              toggle(product);
                            }}
                            onOpen={() => {
                              edit(product);
                            }}
                          />
                        ))}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </m.div>
            </LayoutGroup>
          </MotionConfig>
        </LazyMotion>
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
      {edited !== undefined && (
        <EditProductDrawer
          groceryListId={list.id}
          product={edited}
          readOnly={isGuest}
          showAuthor={list.shared}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
    </div>
  );
}
