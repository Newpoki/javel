import type { GroceryListDetail } from '@javel/groceries-utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createGroceryList, saveGroceryProducts, setProductChecked } from './grocery-api.ts';
import { groceryKeys } from './grocery-queries.ts';

/** Creates a grocery list; it starts empty. */
export function useCreateGroceryList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createGroceryList,
    onSuccess: async (list) => {
      queryClient.setQueryData<GroceryListDetail>(groceryKeys.list(list.id), {
        id: list.id,
        name: list.name,
        products: [],
      });
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Saves which products a list contains (the selection made in the add drawer). */
export function useSaveGroceryProducts(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (labels: readonly string[]) => saveGroceryProducts(groceryListId, labels),
    onSuccess: async (list) => {
      queryClient.setQueryData(groceryKeys.list(groceryListId), list);
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

export type SetProductCheckedVariables = {
  productId: string;
  checked: boolean;
};

/** Checks or unchecks a product, showing the change before the API confirms it. */
export function useSetProductChecked(groceryListId: string) {
  const queryClient = useQueryClient();
  const queryKey = groceryKeys.list(groceryListId);

  const patch = (productId: string, checked: boolean) => {
    queryClient.setQueryData<GroceryListDetail>(queryKey, (list) =>
      list === undefined
        ? list
        : {
            ...list,
            products: list.products.map((product) =>
              product.id === productId ? { ...product, checked } : product,
            ),
          },
    );
  };

  return useMutation({
    mutationFn: ({ productId, checked }: SetProductCheckedVariables) =>
      setProductChecked(groceryListId, productId, checked),
    onMutate: async ({ productId, checked }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GroceryListDetail>(queryKey);
      patch(productId, checked);
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (product) => {
      patch(product.id, product.checked);
    },
  });
}
