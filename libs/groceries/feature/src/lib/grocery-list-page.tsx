import { useGroceryList } from '@javel/groceries-data';
import { getRouteApi } from '@javel/javel-router';

const route = getRouteApi('/_authenticated/groceries/$groceryListId');

/** A grocery list and its products. */
export function GroceryListPage() {
  const { groceryListId } = route.useParams();
  const list = useGroceryList(groceryListId);

  return <h1 className="text-2xl font-semibold break-words">{list.name}</h1>;
}
