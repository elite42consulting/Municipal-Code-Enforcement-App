# CLAUDE.md

Guidance for Claude Code (and developers) working in this repository.

## What this is

The **front end for the municipal code enforcement API**, built on **Vue 3 + Vuetify 4 +
Vite** from [`gcgov/framework-frontend-template`](https://github.com/gcgov/framework-frontend-template).
It inherits authentication, offline data-sync, role-based access control, a snackbar
notification system, and server-driven form metadata from that template.

The API is a separate project
([`municipal-code-enforcement-api`](https://github.com/elite42consulting/municipal-code-enforcement-api))
and is the source of truth for the domain — read its `docs/data-model.md` before changing
anything model-shaped here. `src/interfaces/api/*.ts` mirrors its PHP models.

**Read [`docs/ui-implementation-plan.md`](docs/ui-implementation-plan.md) first** — it says
which screens exist, which are planned, and what open API questions block them.

## Tech stack

| Concern            | Choice                                                        |
|--------------------|--------------------------------------------------------------|
| Framework          | Vue 3.5 (`<script setup>` + Composition API)                 |
| UI library         | **Vuetify 4** (Material Design 3)                             |
| Build tool         | Vite 7                                                        |
| Language           | TypeScript 5.9 (strict)                                       |
| Routing            | `unplugin-vue-router` (file-based) + `vue-router` 4           |
| Layouts            | `vite-plugin-vue-layouts-next`                                |
| State              | Pinia 4 + `pinia-plugin-persistedstate` 4                    |
| Icons              | `@mdi/js` (MDI **SVG**, tree-shakeable)                       |
| HTTP / API         | `@gcgov/apiservice` wrapper over `axios`                      |
| Offline storage    | Dexie (IndexedDB) — wired but unused, see the plan            |
| Linting            | ESLint 10 (flat config) + Prettier                           |

> Versions track the `gcgov/dmr-app` reference app: current stable everywhere, except
> `vue-router` and Vite are held on 4.x and 7.x to match that reference (the vue-router 5 /
> native-typed-routing transition is still settling), and TypeScript is pinned to the 5.x line
> because `vue-tsc` and `typescript-eslint` do not yet support the TypeScript 7 native
> compiler. See [`docs/vuetify-4-upgrade.md`](docs/vuetify-4-upgrade.md).

## Commands

```bash
yarn install     # install dependencies (yarn is the canonical package manager)
yarn dev         # generate dev certs (if missing) + start the dev server on localhost:8080
yarn certs       # (re)generate the local HTTPS dev certificate
yarn build       # type-check (vue-tsc) + production build (vite)
yarn typecheck   # vue-tsc --noEmit
yarn preview     # preview the production build
yarn lint        # eslint (check only)
yarn lint:fix    # eslint --fix
yarn format      # prettier --write src/
```

Adding or renaming a page changes the generated `typed-router.d.ts`, and `vue-tsc` reads it —
so after adding a route, run `npx vite build` (or start `yarn dev`) **before** `yarn typecheck`,
or the type-check fails on a route name it has not seen yet.

`yarn dev` serves over HTTPS via `dev/localhost.key` / `dev/localhost.crt`, which
`dev/generate-certs.mjs` creates automatically (see [`dev/README.md`](dev/README.md)); the certs
are git-ignored, and the dev server falls back to plain HTTP if they can't be generated.

## Architecture

```
src/
  main.ts            App bootstrap; calls registerPlugins()
  plugins/           createVuetify(), Pinia, and router registration
  router/            file-based routes + global auth guard; navigation.ts is the menu config
  layouts/           default layout = AppBar + View (<v-app> shell)
  pages/             file-based routes (each .vue = a route); <route> block sets auth meta
  components/        auto-imported global components (e.g. page-toolbar.vue)
  store/             Pinia stores (ui, user, dataSync) written in setup-store style
  services/          MyApiService (HTTP) and myDb (Dexie)
  models/            plain classes: AuthUser, UiState, ServerDataTable
  interfaces/        TypeScript interfaces, incl. api/* server DTOs with _meta
  errors/            CustomError / AuthError
  styles/            settings.scss (Vuetify SASS variables, fonts)
  constants.ts       env-derived config, role constants, and the domain vocabularies
```

### Key cross-cutting systems

- **Auth & RBAC** — `user.store.ts` holds the token/user; the router guard enforces
  `meta.requiresAuth` / `meta.requiredRoles`; `AuthUser.hasRole()` / `hasAllRoles()` /
  `canViewNavigationItem()` gate UI. Role strings live in `constants.ts` (`ROLE_*`).
- **Notifications** — `ui.store.ts` exposes `sendSnackbar()` and `sendErrorSnackbar()`;
  `App.vue` renders the active snackbar. Never mount ad-hoc `<v-snackbar>`s in pages.
- **Offline sync** — `dataSync.store.ts` + Dexie manage download/upload queues; `App.vue`
  drives periodic sync when `useOffline` is enabled. Currently off — enabling it means
  designing conflict handling for workflow transitions.
- **Server-driven forms** — API DTOs carry a `_meta.fields.<field>` block (label, error,
  errorMessages, hints, success…) that binds directly to Vuetify inputs.

See [`docs/ui-patterns-crud.md`](docs/ui-patterns-crud.md) for the **binding standard** on
building CRUD (list/view/edit/delete) screens, and [`docs/ui-standards.md`](docs/ui-standards.md)
for the broader framework UI conventions (shell, icons, typography, theme, notifications).

## Conventions

- Use `<script setup lang="ts">` and the Composition API. Pinia stores use the **setup
  store** style with `STATE / REACTIONS / ACTIONS` section banners.
- Components are auto-imported — do not add manual imports for anything under
  `src/components/`. Composition APIs (`ref`, `computed`, `onMounted`, `useRoute`…) are
  auto-imported via `unplugin-auto-import`; the generated `auto-imports.d.ts`,
  `components.d.ts`, and `typed-router.d.ts` are committed and regenerated by Vite.
- Icons are imported by name from `@mdi/js` and passed to `:icon` / `:prepend-icon`; never
  use icon-font class names.
- Typography and grid use **Material Design 3** class names (Vuetify 4). See the UI
  standards doc for the MD2 → MD3 mapping.

## Domain-specific rules

- **Role gating is AND-ed.** The router guard calls `hasAllRoles()`, so a `<route>` block
  listing two roles demands *both*. List the single role a page needs.
- **A role is necessary but not sufficient.** Officer and clerk authority is scoped per
  municipality on the server (`municipality.officerUserIds` / `clerkUserIds`). A control gated
  on `ROLE_OFFICER` can still draw a 403 for a town the user is not assigned to; let that
  surface as an error snackbar rather than trying to mirror the server's scoping.
- **Case status is workflow-owned.** It moves only through
  `POST /case/{id}/event/{event}`, never through a form field or a record save. Which events
  are legal comes from `GET /case/{id}/events` — never re-implement the FSM's transition
  table client side.
- **Properties are resolver-owned.** The API geocodes and creates them; the app does not.
  Geocoded fields render read-only, and a new case resolves its property through
  `POST /property/resolve`.
- **The `/public/*` pages are unauthenticated.** They set `meta.requiresAuth: false` and
  `meta.layout: "public"` (a bare shell with no AppBar), and every API call from them passes
  `authentication: false`. They render only what the API's allowlist projections return —
  never widen them to fields an authenticated screen shows. There is no snackbar host under
  that layout, so those pages report errors inline.
- **Files.** `MyApiService.getDownload()` for anything the user should get as a file;
  `getObjectUrl()` for images shown inline (revoke on unmount); `postMultipart()` for uploads
  — not the library's `postForm()`, which drops the multipart boundary.
- **Town filtering.** `municipality.store.ts` holds the selected municipality (persisted) and
  exposes `filterQuery` / `nameFor()`. List pages use `<municipality-filter>` and watch
  `selectedId`, rather than each keeping their own town picker.
- **Interfaces mirror generated output.** `src/interfaces/api/*.ts` is hand-written from the
  PHP models today; the API can generate the same interfaces
  (`app\cli\local.bat /cli/typescript`). When that output is available, diff and switch to it.

## Configuration tokens

Dev-critical template tokens are substituted. Deployment-specific ones (`{prod_api_url}`,
`{prod_app_url}`, `{prod_app_host_regex}`, `{api_client_id}`, `{app_microsoft_client_id}`,
`{app_microsoft_tenant_id}`) are still placeholders in `.env`, `.env.production` and
`public/web-prod.config` — see the README. A production build needs them filled first.
