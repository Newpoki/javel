# Javel

Javel is a set of web applications, each served from its own subdomain and sharing one sign-in,
one design system and one navigation. It is an [Nx](https://nx.dev) monorepo: thin apps under
`apps/` and almost all code in small, focused libraries under `libs/`.

| App         | Development             | Production                  | Access                         | Rendering            |
| ----------- | ----------------------- | --------------------------- | ------------------------------ | -------------------- |
| `hub`       | <http://localhost:4200> | `jasonsavelli.fr`           | signed in                      | Vite SPA             |
| `groceries` | <http://localhost:4201> | `groceries.jasonsavelli.fr` | signed in                      | Vite SPA             |
| `portfolio` | <http://localhost:4202> | `portfolio.jasonsavelli.fr` | public, `/admin` for the owner | TanStack Start (SSR) |
| `sw-code`   | <http://localhost:4203> | `swcode.jasonsavelli.fr`    | signed in                      | Vite SPA             |
| `api`       | <http://localhost:3000> | behind every app's `/api`   | per route                      | Fastify              |

The hub lists the other applications; the portfolio is the public site recruiters and search
engines see, its pages rendered on the server in French and English.

## Stack

| Area      | Tools                                                                                 |
| --------- | ------------------------------------------------------------------------------------- |
| Monorepo  | Nx 24, pnpm 11 workspaces, TypeScript project references, ESM everywhere              |
| Front end | React 19, Vite, TanStack Router / Start, TanStack Query, Axios, shadcn/ui, Tailwind 4 |
| i18n      | i18next + react-i18next (French and English, typed keys)                              |
| API       | Fastify 5, Zod, Better Auth (Google sign-in)                                          |
| Database  | PostgreSQL 17 (Docker), Prisma 7                                                      |
| Quality   | OxLint (type-aware + type-check), OxFmt, Vitest + Testing Library + MSW (API mocks)   |

## Getting started

Requirements: Node.js 24 (see `.nvmrc`), [Corepack](https://nodejs.org/api/corepack.html)
enabled (it provides the pnpm version pinned in `package.json`), and Docker.

```sh
pnpm install
cp .env.example .env          # then fill in the secrets, see below
pnpm db:up                    # start PostgreSQL
pnpm nx run shared-db:db:deploy   # apply the database migrations
pnpm dev                      # the four apps on ports 4200–4203, the API on 3000
```

Signing in on one app signs in on all of them: in development every app is on `localhost`, whose
cookies are shared whatever the port. To open the portfolio's admin panel, put your Google
account's email in `ADMIN_EMAILS`.

### Google sign-in

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create an
   OAuth client of type _Web application_.
2. Add `http://localhost:4200` as an authorized JavaScript origin and
   `http://localhost:4200/api/auth/callback/google` as an authorized redirect URI. Only the hub
   is declared: whichever app the user signs in from, Google calls back the hub
   (`BETTER_AUTH_URL`), which then sends the user back to the page they started from.
3. Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`,
   and set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).

Every app proxies `/api` to the API, so the browser only ever talks to the app's own origin and
the session cookie stays first-party.

## Scripts

| Command                            | Description                                        |
| ---------------------------------- | -------------------------------------------------- |
| `pnpm dev`                         | Every app and the API in watch mode                |
| `pnpm lint`                        | OxLint on every project                            |
| `pnpm typecheck`                   | TypeScript on every project                        |
| `pnpm test`                        | Vitest on every project                            |
| `pnpm build`                       | Production builds                                  |
| `pnpm nx run portfolio:start`      | Build and serve the portfolio as in production     |
| `pnpm format` / `format:check`     | OxFmt                                              |
| `pnpm db:up` / `db:down`           | Start / stop PostgreSQL                            |
| `pnpm nx run shared-db:db:migrate` | Create and apply a migration after a schema change |
| `pnpm graph`                       | Explore the project graph                          |

Use `pnpm nx affected -t lint typecheck test` to only check what a change touches.

## Architecture

```
apps/
  hub/ groceries/ sw-code/   Thin SPAs: wire router, query client and i18n, map routes to pages
  portfolio/                 TanStack Start app: its routes, server rendering, sitemap, robots
  api/                       Thin Fastify server: environment, plugins, routes
libs/
  shared/ui/                 Design system of every app: shadcn/ui components, Tailwind theme
  shared/navigation/         Header, mobile menu, layouts, error pages, list of the apps
  shared/router/             Router setup, session guards, TanStack Router API for shared libs
  shared/i18n/               i18next setup, useLocale(), test helpers
  shared/data/               Axios client, TanStack Query client
  shared/utils/              Framework-free helpers (cn)
  shared/db/                 Prisma schema, migrations and client
  hub|groceries|sw-code/router/   Route tree of each SPA (typed links in its libraries)
  auth/feature/              Login page, user menu, sign-out button
  auth/data/                 Session queries, sign-in/out mutations, MSW mocks
  auth/api/                  Better Auth configuration, Fastify routes, request authentication
  hub/feature/               The cards leading to each app
  groceries/feature/         Grocery lists: lists page, creation form, list page, drawers
  groceries/data/            Grocery list queries and mutations, MSW mocks
  groceries/utils/           API contract shared by the server and the web app (zod schemas)
  groceries/api/             Grocery list routes and their Prisma repository
  portfolio/*-feature/       One package per portfolio page: home, projects, experiences,
                             about, references, admin
  portfolio/utils/           Localized paths and SEO tags (head, JSON-LD, sitemap, robots)
  sw-code|settings/feature/  Pages
```

Code is grouped by **scope** (a business domain, or `shared`), then split by **type**, following
the [Nx folder structure guide](https://nx.dev/docs/kb/folder-structure). A feature `foo` grows
into:

- `libs/foo/feature` – pages and smart components,
- `libs/foo/data` – API calls, queries, mutations and their MSW mocks,
- `libs/foo/utils` – helpers other features may reuse,
- `libs/foo/api` – the feature's API routes, when it has some.

Only create a library when it is needed, and move code to `libs/shared` once a second scope
uses it. Apps have no components, tokens or translations of their own: they compose libraries, so
every app looks and behaves the same.

### Dependency rules

Every project has a `type:*` and a `platform:*` tag (see the `nx` field of its `package.json`).
`@nx/enforce-module-boundaries`, run by OxLint, fails the lint when a rule is broken:

| Type      | May depend on                   |
| --------- | ------------------------------- |
| `app`     | anything                        |
| `feature` | feature, router, ui, data, util |
| `router`  | router, data, util              |
| `ui`      | ui, util                        |
| `data`    | data, util                      |
| `util`    | util                            |
| `api`     | api, db, util                   |
| `db`      | util                            |

`platform:web` and `platform:node` projects may only use their own platform and
`platform:shared` ones.

### Routing

Each SPA declares its routes, without components, in its router library
(`libs/<app>/router/src/routes`, file-based TanStack Router). That library registers the route
tree and re-exports the TanStack Router API, so `<Link to="…">` is type-checked in the app's
feature libraries. Shared libraries import the same API from `@javel/shared-router` and link with
plain paths every app defines (`/`, `/login`, `/settings`). Importing `@tanstack/react-router`
anywhere else is a lint error. Every app has a `/login` and a `/settings` page; its other pages
sit under the `_authenticated` layout, whose `requireSession` guard sends visitors to
`/login?redirect=…`.

`apps/<app>/src/app/route-components.ts` maps each route to its page and to the skeleton shown
while it loads; the map is typed, so a route without a page or a skeleton does not compile. Pages
are lazy-loaded, while skeletons, exported by each feature under `<library>/skeletons`, are
bundled eagerly.

To add a page: create the route file in the router library (the route tree is regenerated by the
dev server, or with `pnpm nx run <app>-router:generate-routes`), build the page in a feature
library with its skeleton, then add both to the route map.

The **portfolio** keeps its routes in `apps/portfolio/src/routes`, as TanStack Start expects, and
attaches the pages from its packages there. Every page sits under an optional language segment,
`/{-$locale}`: `/projects` in French, `/en/projects` in English. Public pages render on the
server with their `head()` (title, description, canonical URL, `hreflang` alternates, Open Graph,
and a schema.org `Person` on the home page); `/login` and `/admin` render in the browser only
(`ssr: false`) and are not indexed. `/sitemap.xml` and `/robots.txt` are server routes.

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
loaders from `<library>/i18n`; each app registers the namespaces it uses in its
`translations.ts`. A test in each library checks that all locales define the same keys. French is
the default locale; supporting another language means adding it to `SUPPORTED_LOCALES` and adding
its JSON files.

Only where the current language comes from differs between apps. In the SPAs it is the user's
preference, shared by every app (see below). In the portfolio it is the URL: the `{-$locale}`
route sets the language of each request's translations, and `LocaleProvider` makes the language
selector open the same page in the other language, which also becomes the preference of the other
apps. A preference chosen elsewhere does not change the language of a portfolio URL: each page
keeps one language, for links and search engines alike.

### Shared preferences

The language and the theme chosen in one app apply to every app: `@javel/shared-preferences`
keeps them in cookies of the domain the apps share, the hub's (`WEB_ORIGIN_HUB`, e.g.
`jasonsavelli.fr`). On `localhost` they need no domain, cookies being shared whatever the port.
Preferences an app kept in its own local storage before are moved to the cookies on first read.

## Conventions

- Everything in the repository is written in English; only translation files are localised.
- ESM only, TypeScript everywhere (configuration files included), with the strictest compiler
  options (`tsconfig.base.json`); relative imports keep their `.ts`/`.tsx` extension.
- Tests are named `*.test.ts(x)` and use Vitest globals; MSW mocks the API in tests only.
- Loading content shows a skeleton of the final UI (see [Loading states](#loading-states)).
- One commit per change, following [Conventional Commits](https://www.conventionalcommits.org).

## Deployment

Each app is deployed on its own subdomain, behind a reverse proxy that also forwards `/api` to
the API on every domain. Only code and configuration examples live in this repository.

### DNS

Point `jasonsavelli.fr` and the `groceries`, `portfolio` and `swcode` subdomains to the server
(A/AAAA records, or a wildcard `*.jasonsavelli.fr`), with a TLS certificate for each name.

### Reverse proxy

| Domain                      | `/api/*`                      | Everything else                                      |
| --------------------------- | ----------------------------- | ---------------------------------------------------- |
| `jasonsavelli.fr`           | API (`pnpm nx run api:start`) | `apps/hub/dist`, falling back to `index.html`        |
| `groceries.jasonsavelli.fr` | API                           | `apps/groceries/dist`, falling back to `index.html`  |
| `swcode.jasonsavelli.fr`    | API                           | `apps/sw-code/dist`, falling back to `index.html`    |
| `portfolio.jasonsavelli.fr` | API                           | the portfolio server (`pnpm nx run portfolio:start`) |

The SPAs are static files: unknown paths must serve `index.html`, and the router takes over. The
portfolio is a Node server rendering each page; it serves its own assets.

### Environment

The API reads `.env` (see `.env.example`); in production:

| Variable               | Value                                                                  |
| ---------------------- | ---------------------------------------------------------------------- |
| `BETTER_AUTH_URL`      | `https://jasonsavelli.fr` (the hub, which serves the Google callback)  |
| `WEB_ORIGIN_HUB`       | `https://jasonsavelli.fr`                                              |
| `WEB_ORIGIN_GROCERIES` | `https://groceries.jasonsavelli.fr`                                    |
| `WEB_ORIGIN_PORTFOLIO` | `https://portfolio.jasonsavelli.fr`                                    |
| `WEB_ORIGIN_SW_CODE`   | `https://swcode.jasonsavelli.fr`                                       |
| `AUTH_COOKIE_DOMAIN`   | `.jasonsavelli.fr`, so the session cookie is shared by every subdomain |
| `ADMIN_EMAILS`         | the email(s) allowed into the portfolio's admin panel                  |

The web apps read the same `WEB_ORIGIN_*` variables when they are built, from the root `.env` or
from the environment of `pnpm build`, to link to each other; `WEB_ORIGIN_PORTFOLIO` is also the
base of the portfolio's canonical URLs and sitemap. They are the only variables of `.env` that
reach the browser. Without them, everything points to the development ports.

In the Google Cloud console, add `https://jasonsavelli.fr` as an authorized JavaScript origin and
`https://jasonsavelli.fr/api/auth/callback/google` as the authorized redirect URI.

### Search engines

Once the portfolio is online, add `portfolio.jasonsavelli.fr` to
[Google Search Console](https://search.google.com/search-console) (and Bing Webmaster Tools),
submit `https://portfolio.jasonsavelli.fr/sitemap.xml`, and check a page with the URL inspection
tool: its HTML must contain the page's content and tags without running JavaScript. Fill in
`OWNER` in `apps/portfolio/src/site.ts` (the profiles in `sameAs`) so the `Person` data links the
portfolio to LinkedIn and GitHub.
