import { createAppRouter, type RouterIds } from '@javel/accountant-router';
import { createQueryClient } from '@javel/shared-data';

import { attachRouteComponents } from './route-components.ts';

const LAYOUTS = new Set<RouterIds>(['__root__', '/_public', '/_authenticated']);
/** Routes only leading to others. */
const REDIRECTS = new Set<RouterIds>(['/_authenticated/']);

describe('attachRouteComponents', () => {
  it('gives every page a component and a skeleton', () => {
    const router = createAppRouter({ queryClient: createQueryClient() });
    const ids = Object.keys(router.routesById).filter((id): id is RouterIds =>
      Object.hasOwn(router.routesById, id),
    );

    attachRouteComponents(router, async () => undefined);

    for (const id of ids.filter((routeId) => !REDIRECTS.has(routeId))) {
      const { options } = router.routesById[id];
      expect(options.component, id).toBeDefined();
      if (!LAYOUTS.has(id)) {
        expect(options.pendingComponent, id).toBeDefined();
      }
    }
  });
});
