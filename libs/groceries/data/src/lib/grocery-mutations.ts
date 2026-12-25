import type {
  GroceryListDetail,
  GroceryListPage,
  SaveGroceryProductsBody,
  UpdateGroceryProductBody,
} from '@javel/groceries-utils';
import { isHttpError } from '@javel/shared-data';
import { sortByIds } from '@javel/shared-utils/order';
import {
  mutationOptions,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import {
  createGroceryList,
  deleteGroceryList,
  deleteGroceryProduct,
  leaveGroceryList,
  removeGroceryListShare,
  renameGroceryList,
  reorderGroceryLists,
  saveGroceryProducts,
  setAllProductsChecked,
  setProductChecked,
  shareGroceryList,
  updateGroceryProduct,
} from './grocery-api.ts';
import { groceryKeys } from './grocery-queries.ts';

/** Creates a grocery list; it starts empty. */
export function useCreateGroceryList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createGroceryList,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Orders the lists of the user, given the ids of those loaded; the others stay after them. */
export function useReorderGroceryLists() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: reorderGroceryLists,
    onSuccess: async (_data, groceryListIds) => {
      // At once, for the lists not to jump back until they are loaded again.
      const queryKey = groceryKeys.lists();
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<InfiniteData<GroceryListPage>>(queryKey, (lists) => {
        if (lists === undefined) {
          return lists;
        }
        const rest = sortByIds(
          lists.pages.flatMap((page) => page.items),
          groceryListIds,
        );
        return {
          ...lists,
          pages: lists.pages.map((page) => ({
            ...page,
            items: rest.splice(0, page.items.length),
          })),
        };
      });
      await queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Renames a grocery list. */
export function useRenameGroceryList(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => renameGroceryList(groceryListId, name),
    onSuccess: async (list) => {
      queryClient.setQueryData(groceryKeys.list(groceryListId), list);
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Deletes a grocery list; it leaves the lists at once. */
export function useDeleteGroceryList() {
  return useMutation(useRemoval(deleteGroceryList));
}

/** Leaves a list shared with the user; it leaves their lists at once. */
export function useLeaveGroceryList() {
  return useMutation(useRemoval(leaveGroceryList));
}

/** Options of a mutation taking a list, given its id, away from the user. */
function useRemoval(remove: (groceryListId: string) => Promise<void>) {
  const queryClient = useQueryClient();

  return mutationOptions({
    mutationFn: remove,
    onSuccess: async (_data, groceryListId) => {
      queryClient.setQueryData<InfiniteData<GroceryListPage>>(groceryKeys.lists(), (lists) =>
        lists === undefined
          ? lists
          : {
              ...lists,
              pages: lists.pages.map((page) => ({
                ...page,
                items: page.items.filter((list) => list.id !== groceryListId),
              })),
            },
      );
      queryClient.removeQueries({ queryKey: groceryKeys.list(groceryListId), exact: true });
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Shares a list with more people, known by their emails. */
export function useShareGroceryList(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (emails: string[]) => shareGroceryList(groceryListId, { emails }),
    onSuccess: async (list) => {
      queryClient.setQueryData(groceryKeys.list(groceryListId), list);
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Stops sharing a list with a person, given the id of their share. */
export function useRemoveGroceryListShare(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (shareId: string) => removeGroceryListShare(groceryListId, shareId),
    onSuccess: async (list) => {
      queryClient.setQueryData(groceryKeys.list(groceryListId), list);
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Checks, or unchecks, every product of a list, showing the change before the API confirms it. */
export function useSetAllProductsChecked(groceryListId: string) {
  const queryClient = useQueryClient();
  const queryKey = groceryKeys.list(groceryListId);

  return useMutation({
    mutationFn: (checked: boolean) => setAllProductsChecked(groceryListId, checked),
    onMutate: async (checked) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GroceryListDetail>(queryKey);
      queryClient.setQueryData<GroceryListDetail>(queryKey, (list) =>
        list === undefined
          ? list
          : {
              ...list,
              products: list.products.map((product) =>
                product.inList ? { ...product, checked } : product,
              ),
            },
      );
      return { previous };
    },
    onError: (_error, _checked, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (list) => {
      queryClient.setQueryData(queryKey, list);
    },
    // The lists show how many products are checked.
    onSettled: () => queryClient.invalidateQueries({ queryKey: groceryKeys.lists() }),
  });
}

/** Adds products to a list, and checks or unchecks some (the changes made in the add drawer). */
export function useSaveGroceryProducts(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (selection: SaveGroceryProductsBody) =>
      saveGroceryProducts(groceryListId, selection),
    onSuccess: async (list) => {
      queryClient.setQueryData(groceryKeys.list(groceryListId), list);
      await queryClient.invalidateQueries({ queryKey: groceryKeys.lists() });
    },
  });
}

/** Deletes a product from a list for good, removing it before the API confirms it. */
export function useDeleteGroceryProduct(groceryListId: string) {
  const queryClient = useQueryClient();
  const queryKey = groceryKeys.list(groceryListId);

  return useMutation({
    mutationFn: (productId: string) => deleteGroceryProduct(groceryListId, productId),
    onMutate: async (productId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GroceryListDetail>(queryKey);
      queryClient.setQueryData<GroceryListDetail>(queryKey, (list) =>
        list === undefined
          ? list
          : { ...list, products: list.products.filter((product) => product.id !== productId) },
      );
      return { previous };
    },
    onError: (_error, _productId, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    // The lists show how many products each one has.
    onSettled: () => queryClient.invalidateQueries({ queryKey: groceryKeys.lists() }),
  });
}

export type UpdateGroceryProductVariables = {
  productId: string;
  changes: UpdateGroceryProductBody;
};

/** Whether a product was refused its new name, another one of the list having it. */
export function isProductLabelTaken(error: unknown): boolean {
  return isHttpError(error, 409);
}

/** Changes the name and details of a product. */
export function useUpdateGroceryProduct(groceryListId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productId, changes }: UpdateGroceryProductVariables) =>
      updateGroceryProduct(groceryListId, productId, changes),
    onSuccess: (saved) => {
      queryClient.setQueryData<GroceryListDetail>(groceryKeys.list(groceryListId), (list) =>
        list === undefined
          ? list
          : {
              ...list,
              products: list.products.map((product) => (product.id === saved.id ? saved : product)),
            },
      );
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
    // The lists show how many products are checked.
    onSettled: () => queryClient.invalidateQueries({ queryKey: groceryKeys.lists() }),
  });
}
