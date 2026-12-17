# Javel

Javel is a web application made of several sub-applications (groceries, SW coupons, …), built
as an [Nx](https://nx.dev) monorepo: a React front end (`apps/javel`) and a Node.js API
(`apps/api`), with almost all code living in small, focused libraries under `libs/`.

## Stack

| Area      | Tools                                                                               |
| --------- | ----------------------------------------------------------------------------------- |
| Monorepo  | Nx 24, pnpm 11 workspaces, TypeScript project references, ESM everywhere            |
| Front end | React 19, Vite, TanStack Router, TanStack Query, Axios, shadcn/ui + Tailwind CSS 4  |
| i18n      | i18next + react-i18next (French and English, typed keys)                            |
| API       | Fastify 5, Zod, Better Auth (Google sign-in)                                        |
| Database  | PostgreSQL 17 (Docker), Prisma 7                                                    |
| Quality   | OxLint (type-aware + type-check), OxFmt, Vitest + Testing Library + MSW (API mocks) |

## Getting started

Requirements: Node.js 24 (see `.nvmrc`), [Corepack](https://nodejs.org/api/corepack.html)
enabled (it provides the pnpm version pinned in `package.json`), and Docker.

```sh
pnpm install
cp .env.example .env          # then fill in the secrets, see below
pnpm db:up                    # start PostgreSQL
pnpm nx run shared-db:db:deploy   # apply the database migrations
pnpm dev                      # web app on http://localhost:4200, API on http://localhost:3000
```

### Google sign-in

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an
   OAuth client of type _Web application_.
2. Add `http://localhost:4200` as an authorized JavaScript origin and
   `http://localhost:4200/api/auth/callback/google` as an authorized redirect URI.
3. Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`,
   and set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).

The web app proxies `/api` to the API, so the browser only ever talks to one origin and the
session cookie stays first-party.

## Scripts

| Command                            | Description                                        |
| ---------------------------------- | -------------------------------------------------- |
| `pnpm dev`                         | Web app and API in watch mode                      |
| `pnpm lint`                        | OxLint on every project                            |
| `pnpm typecheck`                   | TypeScript on every project                        |
| `pnpm test`                        | Vitest on every project                            |
| `pnpm build`                       | Production builds                                  |
| `pnpm format` / `format:check`     | OxFmt                                              |
| `pnpm db:up` / `db:down`           | Start / stop PostgreSQL                            |
| `pnpm nx run shared-db:db:migrate` | Create and apply a migration after a schema change |
| `pnpm graph`                       | Explore the project graph                          |

Use `pnpm nx affected -t lint typecheck test` to only check what a change touches.

## Architecture

```
apps/
  javel/             Thin React app: wires router, query client and i18n, maps routes to pages
  api/               Thin Fastify server: environment, plugins, routes
libs/
  javel/router/      Route tree of the web app (typed links for every library)
  javel/feature/     Application shell: layouts, header, navigation
  shared/ui/         shadcn/ui components, Tailwind theme, theme and language controls
  shared/i18n/       i18next setup, useLocale(), test helpers
  shared/data/       Axios client, TanStack Query client
  shared/utils/      Framework-free helpers (cn)
  shared/db/         Prisma schema, migrations and client
  auth/feature/      Login page, sign-out button
  auth/data/         Session queries, sign-in/out mutations, MSW mocks
  auth/api/          Better Auth configuration, Fastify routes, request authentication
  groceries/feature/ Grocery lists: lists page, creation form, list page, add-products drawer
  groceries/data/    Grocery list queries and mutations, MSW mocks
  groceries/utils/   API contract shared by the server and the web app (zod schemas)
  groceries/api/     Grocery list routes and their Prisma repository
  home|dashboard|sw-coupon|settings/feature/   Pages
```

Code is grouped by **scope** (a business domain, or `shared`), then split by **type**, following
the [Nx folder structure guide](https://nx.dev/docs/kb/folder-structure). A feature `foo` grows
into:

- `libs/foo/feature` – pages and smart components,
- `libs/foo/data` – API calls, queries, mutations and their MSW mocks,
- `libs/foo/utils` – helpers other features may reuse,
- `libs/foo/api` – the feature's API routes, when it has some.

Only create a library when it is needed, and move code to `libs/shared` once a second scope
uses it.

### Dependency rules

Every project has a `type:*` and a `platform:*` tag (see the `nx` field of its `package.json`).
`@nx/enforce-module-boundaries`, run by OxLint, fails the lint when a rule is broken:

| Type      | May depend on                   |
| --------- | ------------------------------- |
| `app`     | anything                        |
| `feature` | feature, router, ui, data, util |
| `router`  | data, util                      |
| `ui`      | ui, util                        |
| `data`    | data, util                      |
| `util`    | util                            |
| `api`     | api, db, util                   |
| `db`      | util                            |

`platform:web` and `platform:node` projects may only use their own platform and
`platform:shared` ones.

### Routing

Routes are declared, without components, in `libs/javel/router/src/routes` (file-based TanStack
Router). That library registers the route tree and re-exports the TanStack Router API, so
`<Link to="…">` is type-checked in every feature library; importing `@tanstack/react-router`
anywhere else is a lint error. `apps/javel/src/app/route-components.ts` maps each route to its
page and to the skeleton shown while it loads; the map is typed, so a route without a page or a
skeleton does not compile. Pages are lazy-loaded, while skeletons, exported by each feature under
`<library>/skeletons`, are bundled eagerly.

To add a page: create the route file in the router library (the route tree is regenerated by the
dev server, or with `pnpm nx run javel-router:generate-routes`), build the page in a feature
library with its skeleton, then add both to the route map.

### Loading states

Content never loads behind a spinner or a "Loading…" text: it shows a **skeleton** reproducing
the layout to come (same containers, sizes and number of rows), so nothing moves when the data
arrives. Each page has one, shown by the router once a load takes over 150 ms and kept at least
300 ms; paginated lists show placeholder items while the next page loads; components depending
on the session show placeholders until it is known.

### Internationalisation

No text is written in JSX: a lint rule rejects literal strings in JSX and in user-facing
attributes. Each library owns a translation namespace in `src/i18n/{fr,en}.json`, declares it on
the `Namespaces` interface of `@javel/shared-i18n` (which types the keys), and exports its
loaders from `<library>/i18n`; the app registers every namespace in
`apps/javel/src/app/translations.ts`. A test in each library checks that all locales define the
same keys. French is the default locale; supporting another language means adding it to
`SUPPORTED_LOCALES` and adding its JSON files.

## Conventions

- Everything in the repository is written in English; only translation files are localised.
- ESM only, TypeScript everywhere (configuration files included), with the strictest compiler
  options (`tsconfig.base.json`); relative imports keep their `.ts`/`.tsx` extension.
- Tests are named `*.test.ts(x)` and use Vitest globals; MSW mocks the API in tests only.
- Loading content shows a skeleton of the final UI (see [Loading states](#loading-states)).
- One commit per change, following [Conventional Commits](https://www.conventionalcommits.org).
