---
paths:
  - 'apps/**/*.tsx'
  - 'libs/**/*.tsx'
---

# Loading states: skeletons only

In this repository, content that is loading is never shown as a spinner, an empty area or a
"Loading…" text. Show a skeleton (`@javel/shared-ui/components/skeleton`) that reproduces the UI
displayed once loaded: same containers, sizes, spacing and approximate number of rows, so that
nothing moves when the content arrives.

- **Pages**: every page has a `<Page>Skeleton` exported from its feature's `./skeletons` entry
  (`src/skeletons.tsx`, kept apart from the pages so the app can bundle it eagerly) and set as the
  route's `pendingComponent` in the app's `src/app/route-components.ts` (e.g.
  `apps/groceries/src/app/route-components.ts`).
- **Paginated or infinite lists**: show placeholder items at the end of the list while the next
  page loads.
- **Parts depending on async state** (session, a query): render placeholders of the same size
  until the state is known, never a wrong state (e.g. a sign-in link before the session loads).
- Mark skeleton containers with `aria-busy="true"` and test them: delay the API with MSW
  `delay()`, check the skeleton shows, then that the content replaces it.

Buttons that run an action may still show their own pending state (disabled, label change).
