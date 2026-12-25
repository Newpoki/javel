import {
  groceryListDetailSchema,
  groceryListPageSchema,
  groceryListSummarySchema,
  groceryProductSchema,
  type CreateGroceryListBody,
  type GroceryListDetail,
  type GroceryListOrderBody,
  type GroceryListPage,
  type GroceryListSummary,
  type GroceryProduct,
  type SaveGroceryProductsBody,
  type UpdateGroceryProductBody,
} from '@javel/groceries-utils';
import { httpClient } from '@javel/shared-data';
import type { ShareBody } from '@javel/shared-utils/sharing';

/** Calls of the grocery list API; responses are checked against the shared contract. */

export async function fetchGroceryListsPage(cursor?: string): Promise<GroceryListPage> {
  const response = await httpClient.get<unknown>('/grocery-lists', {
    params: cursor === undefined ? {} : { cursor },
  });
  return groceryListPageSchema.parse(response.data);
}

export async function fetchGroceryList(groceryListId: string): Promise<GroceryListDetail> {
  const response = await httpClient.get<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}`,
  );
  return groceryListDetailSchema.parse(response.data);
}

/** Orders the lists for the user only. */
export async function reorderGroceryLists(groceryListIds: readonly string[]): Promise<void> {
  await httpClient.put('/grocery-lists/order', {
    groceryListIds: [...groceryListIds],
  } satisfies GroceryListOrderBody);
}

export async function createGroceryList(body: CreateGroceryListBody): Promise<GroceryListSummary> {
  const response = await httpClient.post<unknown>('/grocery-lists', body);
  return groceryListSummarySchema.parse(response.data);
}

export async function renameGroceryList(
  groceryListId: string,
  name: string,
): Promise<GroceryListDetail> {
  const response = await httpClient.patch<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}`,
    { name },
  );
  return groceryListDetailSchema.parse(response.data);
}

export async function deleteGroceryList(groceryListId: string): Promise<void> {
  await httpClient.delete(`/grocery-lists/${encodeURIComponent(groceryListId)}`);
}

export async function setAllProductsChecked(
  groceryListId: string,
  checked: boolean,
): Promise<GroceryListDetail> {
  const response = await httpClient.patch<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/products`,
    { checked },
  );
  return groceryListDetailSchema.parse(response.data);
}

export async function saveGroceryProducts(
  groceryListId: string,
  selection: SaveGroceryProductsBody,
): Promise<GroceryListDetail> {
  const response = await httpClient.put<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/products`,
    selection,
  );
  return groceryListDetailSchema.parse(response.data);
}

export async function deleteGroceryProduct(
  groceryListId: string,
  productId: string,
): Promise<void> {
  await httpClient.delete(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/products/${encodeURIComponent(productId)}`,
  );
}

export async function updateGroceryProduct(
  groceryListId: string,
  productId: string,
  changes: UpdateGroceryProductBody,
): Promise<GroceryProduct> {
  const response = await httpClient.put<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/products/${encodeURIComponent(productId)}`,
    changes,
  );
  return groceryProductSchema.parse(response.data);
}

export async function setProductChecked(
  groceryListId: string,
  productId: string,
  checked: boolean,
): Promise<GroceryProduct> {
  const response = await httpClient.patch<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/products/${encodeURIComponent(productId)}`,
    { checked },
  );
  return groceryProductSchema.parse(response.data);
}

export async function shareGroceryList(
  groceryListId: string,
  body: ShareBody,
): Promise<GroceryListDetail> {
  const response = await httpClient.post<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/shares`,
    body,
  );
  return groceryListDetailSchema.parse(response.data);
}

export async function removeGroceryListShare(
  groceryListId: string,
  shareId: string,
): Promise<GroceryListDetail> {
  const response = await httpClient.delete<unknown>(
    `/grocery-lists/${encodeURIComponent(groceryListId)}/shares/${encodeURIComponent(shareId)}`,
  );
  return groceryListDetailSchema.parse(response.data);
}

/** Takes the user out of a list shared with them. */
export async function leaveGroceryList(groceryListId: string): Promise<void> {
  await httpClient.delete(`/grocery-lists/${encodeURIComponent(groceryListId)}/membership`);
}
