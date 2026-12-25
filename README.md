# Javel

Javel is a set of web applications, each served from its own subdomain and sharing one sign-in,
one design system and one navigation. It is an [Nx](https://nx.dev) monorepo: thin apps under
`apps/` and almost all code in small, focused libraries under `libs/`.

| App          | Development             | Production                   | Access                            | Rendering            |
| ------------ | ----------------------- | ---------------------------- | --------------------------------- | -------------------- |
| `hub`        | <http://localhost:4200> | `jasonsavelli.fr`            | public                            | Vite SPA             |
| `groceries`  | <http://localhost:4201> | `groceries.jasonsavelli.fr`  | signed in                         | Vite SPA             |
| `portfolio`  | <http://localhost:4202> | `portfolio.jasonsavelli.fr`  | public, `/admin` for the owner    | TanStack Start (SSR) |
| `accountant` | <http://localhost:4203> | `accountant.jasonsavelli.fr` | signed in                         | Vite SPA             |
| `tidy`       | <http://localhost:4204> | `tidy.jasonsavelli.fr`       | signed in, `/admin` for the owner | Vite SPA             |
| `api`        | <http://localhost:3000> | behind every app's `/api`    | per route                         | Fastify              |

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
4. For the exports of Accountant, enable the **Google Sheets API** and the **Google Drive API** in
   the same project, and add the `https://www.googleapis.com/auth/drive.file` scope to the consent
   screen. Users grant it on their first export only: signing in asks for nothing more.

Every app proxies `/api` to the API, so the browser only ever talks to the app's own origin and
the session cookie stays first-party.

### Trying a branch on a phone

To check a pull request before merging it, switch to its branch, apply its migrations if it has
any, then:

1. Run `pnpm dev --host`, which opens the apps to the local network.
2. On the computer, sign in on <http://localhost:4200> with an account of `ADMIN_EMAILS`, and open
   the settings (`/settings`) of the app to try.
3. In _Mobile debugging_, scan the QR code with a phone on the same Wi-Fi: it opens this app,
   signed in on every other.

Google refuses to call back local addresses, so the code takes the session of the computer to the
phone. It works once, within a minute, and the page renews it. It comes from a plugin of the
development servers (`libs/shared/dev-server`), which no build contains, and the section only
shows in development, to admins, on the computer itself.

- Both devices share one session: signing out of one signs out of the other.
- Sign in, sign out and export to Google Sheets from the computer: the API only accepts these
  from the `WEB_ORIGIN_*` addresses.
- Everyone on the network can open the apps meanwhile, and the traffic is not encrypted: use a
  Wi-Fi you trust.

## Scripts

| Command                            | Description                                        |
| ---------------------------------- | -------------------------------------------------- |
| `pnpm dev`                         | Every app and the API in watch mode                |
| `pnpm dev --host`                  | The same, opened to the devices on the network     |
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
  hub/ groceries/ accountant/ tidy/  Thin SPAs: wire router, query client and i18n, map
                             routes to pages
  portfolio/                 TanStack Start app: its routes, server rendering, sitemap, robots
  api/                       Thin Fastify server: environment, plugins, routes
libs/
  shared/ui/                 Design system of every app: shadcn/ui components, charts after EvilCharts, Tailwind theme
  shared/navigation/         Header, mobile menu, layouts, error pages, list of the apps
  shared/router/             Router setup, session guards, TanStack Router API for shared libs
  shared/i18n/               i18next setup, useLocale(), test helpers
  shared/data/               Axios client, TanStack Query client, live updates
  shared/api/                Helpers of the API routes: uploaded images, live events, page cursors
  shared/utils/              Framework-free helpers (cn, days, decimal fields, accepted images, sharing rules)
  shared/dev-server/         Plugin of the development servers: the QR code opening an app on a phone
  shared/db/                 Prisma schema, migrations and client
  hub|groceries|accountant|tidy/router/   Route tree of each SPA (typed links in its libraries)
  auth/feature/              Login page, user menu, sign-out button, sharing drawer
  auth/data/                 Session queries, sign-in/out mutations, MSW mocks
  auth/api/                  Better Auth configuration, Fastify routes, request authentication
  hub/feature/               The cards leading to each app
  groceries/feature/         Grocery lists: lists page, creation form, list page, drawers
  groceries/data/            Grocery list queries and mutations, MSW mocks
  groceries/utils/           API contract shared by the server and the web app (zod schemas)
  groceries/api/             Grocery list routes and their Prisma repository
  portfolio/*-feature/       One package per portfolio page: home, projects, experiences,
                             about, references, admin
  portfolio/data/            Project and experience queries and mutations, MSW mocks
  portfolio/utils/           Localized paths, SEO tags (head, JSON-LD, sitemap, robots), API
                             contract (zod schemas, rich text)
  portfolio/api/             Project, experience and image routes, Prisma repository
  accountant/feature/        Accounts, their transactions, and the dashboard of each
  accountant/data/           Account queries and mutations, MSW mocks
  accountant/utils/          API contract, balances and periods, amounts in cents
  accountant/api/            Account and transaction routes, Prisma repository
  tidy/feature/              Houses, their rooms and tasks, and the history of the cleaning app
  tidy/admin-feature/        Admin panel: the rooms and tasks offered to everyone
  tidy/data/                 House, room, history and catalogue queries and mutations, MSW mocks
  tidy/utils/                API contract, how clean tasks and rooms are, grouping of the history
  tidy/api/                  House, room, task, history and catalogue routes, Prisma repository
  settings/feature/          Settings page: language, theme and, in development, mobile debugging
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
anywhere else is a lint error. Every app has a `/login` and a `/settings` page. The pages
requiring a signed-in user sit under the `_authenticated` layout, whose `requireSession` guard
sends visitors to `/login?redirect=…`; the hub has none, so that visitors see the apps first.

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

### Content of the portfolio

The home, about and references pages are written in the `src/i18n/{fr,en}.json` of their
packages. Projects and experiences live in PostgreSQL and are edited at `/admin`, without a
deployment. The server rendering the pages reads them from the API at `API_ORIGIN`
(`http://localhost:3000` by default).

The admin panel is for the users whose verified email is in `ADMIN_EMAILS` only:

- **API**: every route under `/api/portfolio/admin` sits behind one hook, which answers 401 to
  visitors and 403 to other users. Add admin routes to that plugin
  (`libs/portfolio/api/src/lib/admin-routes.ts`) and they are covered.
- **Pages**: every page under `/admin` sits below a route guarded by `requireAdmin`, which runs
  before they load anything.
- **Link**: the navigation shows it to them alone.

Images are files in `UPLOADS_DIR` (`uploads/` locally, a Docker volume in production); the
database holds their name, type and size. Replacing an image or deleting its project deletes the
file; images uploaded but never saved go after a day, at the next upload.

### Shared grocery lists, houses and accounts

The owner of a grocery list, a house or an account shares it with emails (`GroceryListShare`,
`TidyHouseShare`, `AccountantAccountShare`): whoever signs in with one of them, verified, reaches it, even if their account
did not exist yet. No message is sent.

- **Rights**: guests can leave. Besides, those of a list see it, add products, check and uncheck
  them; those of a house see everything in it, history included, and mark its tasks as done; those
  of an account do anything with it but share it and delete it. Everything else is for the owner.
  In the `prisma-repository.ts` of the three APIs, `accessibleBy` and
  `ownedBy` hold these rules: every query goes through one of them, and a refusal is a 404.
- **Privacy**: only the owner is told the emails and who has not signed in yet
  (`presentSharing`).
- **Live updates**: the pages showing something shared open `GET /api/grocery-lists/events`,
  `GET /api/tidy/events` or `GET /api/accountant/events` (server-sent events), which name what
  changed; the page then loads it again. Nothing shared, no connection, but in Accountant, where
  the payments of a card come from a phone. A route changing a list
  must call `announce`, one changing a house `announcing`; those of Accountant are told by two
  hooks, which find the accounts a change touches from its parameters and its body.
- Connections live in the memory of the API (`createLiveEvents`): running several instances would
  need a relay between them, e.g. PostgreSQL's `LISTEN`/`NOTIFY`.

### Order of the lists, houses and accounts

Each person orders the ones they reach for themselves, after a long press on one
(`GroceryListPosition`, `TidyHousePosition`, `AccountantAccountPosition`). Houses and accounts never
placed come last, oldest first; grocery lists come first, newest first. The pages share
`ReorderableList` and `useReordering` of `libs/shared/ui`.

### Tidy: houses, rooms and their tasks

- **Houses** (`TidyHouse`) hold the rooms, and are seen by their owner and their guests (see above). A
  task moves between the rooms of its house only.
- **Images of the houses** are files in `UPLOADS_DIR`, as those of the portfolio, but private: the
  API gives them to those who can access the house alone. The browser shrinks them before sending them,
  which also removes where a photo was taken. Replacing an image or deleting its house deletes the
  file. The whole image is kept, with the part its owner chose to show (`imageX`, `imageY`: an
  `object-position`); it has the same shape everywhere (`COVER_ASPECT_RATIO`).
- **Cleanliness** (`libs/tidy/utils/src/lib/cleanliness.ts`): a task is full when just done and
  empty once its frequency has gone by, in real months and years. Above 50 % it shines, above
  20 % it is good enough, below it is time to clean. A room is the average of its tasks, and so is a
  house, all its rooms together. Nothing is
  stored but the last cleaning.
- **Catalogue**: the rooms and tasks offered (`TidyRoomType`, `TidyTaskPreset`) come from a
  migration, then the administrator edits them at `/admin`. A task may belong to several rooms, and
  always to one at least. Users get copies: editing the catalogue never changes their rooms.
- **Difficulty** (`TidyDifficulty`): easy, medium or hard, a task earns 1, 2 or 3 points
  (`DIFFICULTY_POINTS`). The catalogue suggests it, as it does the frequency, and users change it for
  their own tasks. It is copied to the history with each cleaning, as are the points earned: they are
  kept when the task is edited or deleted. Only deleting the entry takes them away.
- **Points** (`libs/tidy/utils/src/lib/points.ts`): once earned, a task gives some again after half of
  its frequency, when it would no longer shine. Doing it before is recorded, for 0 point, and so is what
  was done before the task was added. `earnedAt` keeps when points were earned: correcting the date of
  a cleaning does not bring the next ones closer.
- **Names** are copied in every language, so that they follow the one of the user until renamed.
- **History** (`TidyCompletion`): one entry per cleaning, with the names at that time: it outlives
  the tasks, rooms and houses. Adding a task fills its bar without writing any entry. Telling an earlier
  date corrects the latest entry, which keeps its author and its points; a later one adds an entry.
  It loads a hundred entries at a time, by date. Only the owner of a house deletes its entries:
  when it is the latest of a task, the task goes back to the entry before or, without any, to when
  it was added. A date that was corrected is not kept.

### Accountant: accounts and their transactions

- **Accounts** (`AccountantAccount`) belong to the user who created them, who may share them (see
  above). Each transaction and recurrence keeps who added it (`createdById`), shown in the accounts
  that are shared; it stays once its author deletes their Javel account.
- **Amounts** are whole numbers of cents everywhere, in the database, the API and the calculations,
  so that sums are exact. They become euros in fields and on screen only
  (`libs/accountant/utils/src/lib/money.ts`). Euros are the only currency.
- **Transactions** (`AccountantTransaction`) are expenses or incomes, always positive: `kind` tells
  their direction. Dated after today, they are still to come. `debitedAt` tells when its user
  said that the bank debited it, or credited it: null, it did not yet. It changes no balance.
- **Internal transfers** (`POST /api/accountant/transfers`) add an expense to an account the user
  reaches and an income to another, together or not at all. Each points to the other (`counterpartId`): the
  amount, the date, the tags and `debitedAt` change on both sides, and deleting one deletes the other.
  Only labels are apart. Being immediate, they are debited unless told otherwise. When an account is deleted, the other side stays, as an ordinary transaction.
- **Recurrences** (`AccountantRecurrence`) add an expense, an income or a transfer on the same day
  of every month, or the last day of shorter months, from a first month and maybe up to a last one
  (`libs/accountant/utils/src/lib/recurrences.ts`). Their transactions are ordinary ones, which keep
  the recurrence and their month (`recurrenceId`, `occurrence`, unique together per account).
  - No scheduled task adds them: before reading accounts, the API adds those that recurrences owe up
    to the current month of the time zone furthest ahead (UTC+14), so that every user finds the
    transactions of their month, and a server stopped for a while catches up.
  - `generatedThrough` is the last month a recurrence went through. A month is gone through once,
    by a single request even when several come at once: deleting its transaction skips it for good.
  - Its own `debitedAt` is that of its first transaction; the next ones are not debited yet, but
    those of transfers, which are as soon as they are added.
  - Changing a recurrence changes its transactions after today, sent by the browser, and the months
    after; past transactions never change. Stopping one deletes its transactions to come and leaves
    the others as ordinary transactions. It goes with either account of a transfer.
- **Tags** (`AccountantTag`) are a name and a colour of an account, shared by its members. The
  colour is a preset, which each theme shows its own way, or any code such as `#3b82f6`. A new
  one is sent with the transaction it is typed for, and created in the same database transaction;
  names are unique in an account whatever their case. Deleting a tag takes it off every
  transaction. Each side of a transfer has the tags of its own account: one chosen on a side is
  found by its name on the other, or created there.
- **History** (`AccountantActivity`): every change writes who did what in the same database
  transaction, in both accounts of a transfer, with a snapshot of what it was about
  (`libs/accountant/utils/src/lib/activity.ts`), readable once that is changed or deleted. The
  transactions recurrences add are left out. Only the holder is told the emails of the people
  invited. It loads thirty entries at a time, by date, and goes with its account.
- **Cards** (`AccountantCard`): an account has any number of payment cards, each seen by the person
  who added it only. A card keeps a skin, a holder and its last three digits: its number and its
  expiry date are never asked for. A skin is an id in `libs/accountant/utils/src/lib/card-skins.ts`
  and a look in `libs/accountant/feature/src/lib/card-skins.ts`, which recalls a bank without copying
  its logo.
- **Payments of the cards** (`POST /api/accountant/card-payments`): on an iPhone, a _Wallet_
  automation of Shortcuts (iOS 27 or later) sends the amount and the merchant of each payment, which
  become an expense of the day in France. iOS gives no id of the card: each card has its own
  automation, and its own token in the `Authorization` header.
  - The automation is a file of the app, `apps/accountant/public/accountant-automation.shortcut`, which
    asks for the card and its token when installed. It calls the production server. It does not depend
    on the iCloud link that it came from, and the copies already installed do not depend on it.
  - It is for iPhones only, which the form adding a card tells. On iOS 27, the last button of the
    installation, _Add Shortcut_, does nothing: _Skip Shortcut_ installs it, as the steps shown say.
  - **Its signature**: iOS only installs files signed by Apple. The certificate of this one was issued on
    2026-12-24 and **expires on 2028-01-19**. Whether iOS refuses the file from then on is unknown:
    renew it before. Its first bytes are `AEA1`, a little-endian length at byte 8, then from byte 12 a
    property list whose `SigningCertificateChain` starts with this certificate (DER).
  - **Changing or renewing it**: share the automation from the Shortcuts app of an iPhone as an iCloud
    link, with neither a card nor a real token in it. Then
    `https://www.icloud.com/shortcuts/api/records/<id of the link>` tells, in
    `fields.signedShortcut.value.downloadURL`, where to download the signed file. Replace the file, and
    the dates above.
  - Its expenses show the card to its owner, and only that a phone added them to the other members of
    the account. Deleting a card only drops its token and hides it, for them to keep telling it.
  - A token is told once, when its card is added, and kept hashed. It opens this route only, until the
    card is deleted or its owner loses access to the account.
  - The answer is a sentence, in the language of the phone, which the automation shows as a
    notification. A payment without an amount in euros is refused: iOS sometimes sends none.
  - iOS does not tell the payments that the bank declined. The same payment of a card again within
    five minutes is added, and pointed out as a possible duplicate.
- **Starting balance**: what an account holds when created becomes its opening transaction
  (`opening`), an income, or an expense when negative, dated on the day of creation and labelled in
  the language of the user. It counts as any other transaction, but nobody changes nor deletes it,
  and editing the account only renames it.
- **Balance** (`libs/accountant/utils/src/lib/balance.ts`): what came in, minus what went out, up
  to the end of the current month: what is still to come by then is already spoken for. The
  account page tells what it holds today beside it. It is never stored.
- **Today** is the day of the device: the web application sends it with the list of accounts, as
  the server cannot tell.
- An account loads with all its transactions, for its period to change at once. Accounts with many
  thousands of them would need pages.
- **Exports** (`POST /api/accountant/accounts/:accountId/export`) archive transactions in a Google
  Sheets document of the account and of the person, in their own Google Drive
  (`AccountantExportDocument`), created on their first export under a name they choose (for a
  guest, it suggests "(Compte de …)" after it, with the name of the holder), then added to: a sheet per month, the latest at the left. Each sheet has a table of incomes
  (transfers received included) below the balance at the end of the month before (the real one,
  whatever the filters), which its total counts as money in, one of expenses, then one of the transfers sent, each with its title, its
  border and its total, and what is left once all of them are counted. An export of incomes has
  their table only; one of expenses, those of expenses and transfers.
  - The browser works the months out (`libs/accountant/utils/src/lib/export.ts`) and sends exactly
    what the user previewed; the server writes them without working them out again.
  - Users grant access to the files that Javel creates (`drive.file`) on their first export, through
    Better Auth's `link-social`; tokens stay on the server, and are not refreshed: when one has
    expired, the user goes through Google again.
  - The id of the sheet of a month is the month, e.g. `202611`: renamed, it is still recognised. A
    month already in the document is only replaced once the user agrees, and all months are written
    in a single `batchUpdate`, applied entirely or not at all; the server then reads them again.
  - The document is locked with Google Drive (`contentRestrictions`) against changes made by mistake,
    unlocked only while writing. Once deleted or in the trash, a new one needs a name.
  - `fake-google.ts` stands for Google in the tests.

### Page transitions

On touch devices, the pages of every app slide over one another as in native applications: in from
the right when going deeper, back to the right when returning. `createAppRouter` starts them
(`libs/shared/router/src/page-transitions.ts`) and `globals.css` of `shared-ui` animates them, with
the View Transitions API; browsers without its types, before Safari 18.2, change pages at once.

A route nested in a page, such as the drawer of a task, does not slide. For a link between two
views of the same page, such as tabs, pass `viewTransition={false}`.

### Loading states

Content never loads behind a spinner or a "Loading…" text: it shows a **skeleton** reproducing
the layout to come (same containers, sizes and number of rows), so nothing moves when the data
arrives. Each page has one, shown by the router once a load takes over 150 ms and kept at least
300 ms; paginated lists show placeholder items while the next page loads; components depending
on the session show placeholders until it is known. A page long to draw, as that of an account with its
charts, also shows its skeleton first once loaded (`useDeferredValue(true, false)`): drawing it at once
would keep the previous page on screen.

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

Every app runs on one server (a Hostinger VPS with Ubuntu 26.04) with Docker Compose, each on its
own subdomain. GitHub Actions checks every push, and deploys what a push to `main` affects.

| Domain                       | `/api/*` | Everything else                                  |
| ---------------------------- | -------- | ------------------------------------------------ |
| `jasonsavelli.fr`            | API      | hub (static files, falling back to `index.html`) |
| `groceries.jasonsavelli.fr`  | API      | groceries (static files)                         |
| `accountant.jasonsavelli.fr` | API      | accountant (static files)                        |
| `tidy.jasonsavelli.fr`       | API      | tidy (static files)                              |
| `portfolio.jasonsavelli.fr`  | API      | the portfolio server, rendering each page        |

`deploy/` holds everything the server runs: `compose.yaml` (Caddy, PostgreSQL, the API, the
migrations and the apps), the `Caddyfile` of the reverse proxy, which obtains a TLS certificate
for each name, the Dockerfiles of the images, `.env.example` and `setup-server.sh`.

### Pipeline

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main`:

1. **Checks**: `format:check`, the workspace lint, then `nx affected -t lint typecheck test build`
   on the projects changed since the last successful run of `main` (`nrwl/nx-set-shas`), with
   the Nx cache kept between runs.
2. **Images** (pushes to `main` only): each affected app is packaged and pushed to GHCR as
   `ghcr.io/newpoki/javel-<app>`, tagged `latest` and with the commit SHA. A deployed API also
   ships the migrations image (`javel-migrate`).
3. **Deploy**: over SSH, the server receives `compose.yaml` and the `Caddyfile`, pulls the new
   images, applies the migrations, and `docker compose up -d` restarts the changed services.

A run triggered by hand (_Actions → CI → Run workflow_, with _all_ checked) checks and deploys
every app. A failed run leaves its changes to the next one, which compares with the last
successful commit.

### GitHub configuration

In _Settings → Secrets and variables → Actions_:

| Kind     | Name                    | Value                                   |
| -------- | ----------------------- | --------------------------------------- |
| Variable | `WEB_ORIGIN_HUB`        | `https://jasonsavelli.fr`               |
| Variable | `WEB_ORIGIN_GROCERIES`  | `https://groceries.jasonsavelli.fr`     |
| Variable | `WEB_ORIGIN_PORTFOLIO`  | `https://portfolio.jasonsavelli.fr`     |
| Variable | `WEB_ORIGIN_ACCOUNTANT` | `https://accountant.jasonsavelli.fr`    |
| Variable | `WEB_ORIGIN_TIDY`       | `https://tidy.jasonsavelli.fr`          |
| Secret   | `DEPLOY_HOST`           | the server's IP address                 |
| Secret   | `DEPLOY_USER`           | `deploy`                                |
| Secret   | `DEPLOY_SSH_KEY`        | the private key the CI connects with    |
| Secret   | `DEPLOY_KNOWN_HOSTS`    | the output of `ssh-keyscan <server IP>` |

The deploy job runs in the `production` environment (_Settings → Environments_), which can
require an approval or restrict deployments to `main`.

### Server setup

Done once:

1. Create the server (Ubuntu 24.04 or later, 4 GB of RAM) with your personal SSH key.
2. Create a key pair for the CI (`ssh-keygen -t ed25519 -f ~/.ssh/javel-deploy -N ""`), then run
   `deploy/setup-server.sh` as root with its public key (see the script's header). It installs
   Docker and creates the `deploy` user.
3. As `deploy`, log Docker in to GHCR with a token that can only read packages
   (`docker login ghcr.io -u <github user>`), unless the packages are public.
4. Point `jasonsavelli.fr` and the `www`, `groceries`, `portfolio`, `accountant` and `tidy` subdomains to
   the server (OVH: _Domain names → DNS zone_, `A` and `AAAA` records).
5. Copy `deploy/.env.example` to `/opt/javel/.env` and fill it in.
6. In the Google Cloud console, add `https://jasonsavelli.fr` as an authorized JavaScript origin
   and `https://jasonsavelli.fr/api/auth/callback/google` as the authorized redirect URI.
7. Run the workflow by hand with _all_ checked.

### Operations

Run from `/opt/javel` on the server, as `deploy`:

| Task                  | Command                                                                          |
| --------------------- | -------------------------------------------------------------------------------- |
| State of the services | `docker compose ps`                                                              |
| Logs of a service     | `docker compose logs -f api`                                                     |
| Roll an app back      | `API_TAG=<commit sha> docker compose up -d api` (`HUB_TAG`, `PORTFOLIO_TAG`…)    |
| Back up the database  | `docker compose exec -T postgres pg_dump -U javel javel \| gzip > backup.sql.gz` |
| Restore a backup      | `gunzip -c backup.sql.gz \| docker compose exec -T postgres psql -U javel javel` |
| Open a database shell | `docker compose exec postgres psql -U javel javel`                               |
| Back up the images    | `docker compose exec -T api tar -C /data/uploads -czf - . > uploads.tar.gz`      |
| Restore the images    | `docker compose exec -T api tar -C /data/uploads -xzf - < uploads.tar.gz`        |

A rollback lasts until the next deploy, which brings every service back to `latest`. Security
updates of the system are installed automatically.

### Adding or removing an app

Each web app has its own subdomain, development port and `WEB_ORIGIN_<APP>` variable (e.g.
`accountant`: `accountant.jasonsavelli.fr`, port 4203, `WEB_ORIGIN_ACCOUNTANT`).

In the code, copy the closest SPA (`apps/accountant`, `libs/accountant/{feature,router}`),
rename it, then update every place that lists the apps (`git grep -i <an existing app>`):

- `libs/shared/navigation`: `APP_IDS`, `DEV_PORTS`, `CONFIGURED_URLS`,
  `vite-env.d.ts`, and the app's name and description in `src/i18n/{fr,en}.json`; the hub's
  `app-icon.tsx` and `apps-page.test.tsx`.
- `apps/api/src/env.ts` (`WEB_ORIGIN_<APP>` with its dev port, in `webOrigins`) and its test.
- `.env.example`, `deploy/.env.example`, `nx.json` (env inputs of `sharedGlobals`), the `dev`
  script of the root `package.json`, the references of `tsconfig.json`.
- `deploy/Caddyfile` (a site), `deploy/compose.yaml` (a service with its `<APP>_TAG`), and in
  `.github/workflows/ci.yml` the `deployable` list and the `WEB_ORIGIN_*` of the build step.
- This README: the apps table, the architecture tree, the domains and the Actions variables.
- `pnpm install`, to update the lockfile.

Then, **before pushing** (the CI builds the apps with the variable; without it, their links
point to `localhost`):

1. DNS: an `A` record for the subdomain to the server's IP, at OVH (_Web Cloud → Domain names →
   jasonsavelli.fr → DNS zone_). Check it with `dig +short <subdomain>.jasonsavelli.fr @1.1.1.1`.
2. GitHub: the Actions variable `WEB_ORIGIN_<APP>` = `https://<subdomain>.jasonsavelli.fr`.
3. Server: the same line in `/opt/javel/.env`, read by the API (CORS, sign-in return addresses):
   ```sh
   ssh deploy@<server IP> \
     "echo 'WEB_ORIGIN_<APP>=https://<subdomain>.jasonsavelli.fr' >> /opt/javel/.env"
   ```
4. Push: the CI deploys the new app and rebuilds the others, whose navigation changed; Caddy
   obtains the certificate by itself. Google OAuth needs no change: only the hub serves the
   sign-in callback.

To remove an app, undo the same changes; then delete its Actions variable, its line in
`/opt/javel/.env` (`sed -i '/^WEB_ORIGIN_<APP>=/d' /opt/javel/.env`), its DNS record and, if
you like, its `javel-<app>` package on GHCR. The next deploy removes its container.

### Environment

The API reads the server's `/opt/javel/.env` (see `deploy/.env.example`). The web apps read the
`WEB_ORIGIN_*` variables when they are built, from the root `.env` locally or from the Actions
variables in the CI, to link to each other; `WEB_ORIGIN_PORTFOLIO` is also the base of the
portfolio's canonical URLs and sitemap. They are the only variables that reach the browser.
Without them, everything points to the development ports.

### Search engines

Once the portfolio is online, add `portfolio.jasonsavelli.fr` to
[Google Search Console](https://search.google.com/search-console) (and Bing Webmaster Tools),
submit `https://portfolio.jasonsavelli.fr/sitemap.xml`, and check a page with the URL inspection
tool: its HTML must contain the page's content and tags without running JavaScript. Fill in
`OWNER` in `apps/portfolio/src/site.ts` (the profiles in `sameAs`) so the `Person` data links the
portfolio to LinkedIn and GitHub.
