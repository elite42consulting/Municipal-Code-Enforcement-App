# UI Standards

Conventions for building consistent screens in Garrett County frontend apps. These are the
patterns baked into this template (and the DMR app that shares this framework). Follow them
so every app looks and behaves the same way. Examples below are lifted from the working
code in `src/pages/`.

> **CRUD screens have a stricter, binding standard.** For list / view / edit / delete entity
> screens, follow [`ui-patterns-crud.md`](ui-patterns-crud.md) — it is the authoritative spec
> for page toolbars, the view-first edit/save flow, delete confirmation dialogs, and table
> edit-access buttons. This document covers the broader framework conventions (shell, icons,
> typography, theme, notifications) that apply to every screen.

- [Application shell & layout](#application-shell--layout)
- [Page structure](#page-structure)
- [Loading, empty & error states](#loading-empty--error-states)
- [Data fetching & UiState](#data-fetching--uistate)
- [Server-driven forms (`_meta`)](#server-driven-forms-_meta)
- [Data tables](#data-tables)
- [Notifications (snackbars)](#notifications-snackbars)
- [Icons](#icons)
- [Typography (Material Design 3)](#typography-material-design-3)
- [Grid & spacing](#grid--spacing)
- [Theme & color](#theme--color)
- [Routing & access control](#routing--access-control)
- [Do / Don't quick reference](#do--dont-quick-reference)

---

## Application shell & layout

The app is wrapped in a single `<v-app>` provided by the default layout
(`src/layouts/default.vue`), which composes an `AppBar` and a `View` (`<v-main>`). Pages
render inside `<v-main>` via `<router-view>`. Do not add another `<v-app>` in a page.

The **AppBar** owns global chrome: the data-driven navigation menu, the sign-in/out menu,
the offline-sync status, and a top progress bar bound to `uiStore.isNavigating`.

## Page structure

A page is a `page-toolbar` (title + actions) followed by a `<v-container>` for content:

```vue
<template>
  <page-toolbar :title="title">
    <v-btn color="primary" to="/user/new" v-if="userStore.user?.hasRole(constants.ROLE_USER_WRITE)">
      <v-icon>{{ mdiPlus }}</v-icon>
      Add User
    </v-btn>
  </page-toolbar>

  <v-container>
    <!-- content -->
  </v-container>
</template>
```

- `page-toolbar` is an auto-imported component; pass toolbar actions as slot content.
- Toolbar action buttons are gated by role (`hasRole`) and by UI state (hidden while
  loading or errored).
- Keep one `<v-container>` per page for consistent gutters/max-width.

## Loading, empty & error states

Every data-backed view renders three mutually exclusive states in this order:

```vue
<v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

<v-alert v-else-if="ui.loadingError.error" :text="ui.loadingError.errorMessage"
         type="warning" :icon="mdiAlert"></v-alert>

<v-data-table v-else :headers="headers" :items="users"></v-data-table>
```

- Use `<v-skeleton-loader>` (not a bare spinner) with a `type` that matches the content
  (`table`, `card`, `article`, …).
- Surface load failures inline with `<v-alert type="warning">`, never a blank screen.

## Data fetching & UiState

Load data in an `_entry()` function called from `onMounted`, and track progress with a
`UiState` instance (`src/models/UiState.ts`). `UiState` provides a flag + dialog + error
triple for each operation: `loading`, `adding`, `saving`, `editing`, `removing`,
`downloading`.

```ts
const ui: Ref<UiState> = ref(new UiState())

const _entry = async () => {
  ui.value.loading = true
  try {
    const apiResponse = await MyApiService.get('/user?limit=10000')
    users.value = await apiResponse.json()
  } catch (e: unknown) {
    ui.value.loadingError.error = true
    ui.value.loadingError.errorMessage = e instanceof Error ? e.message : 'Error getting users'
  } finally {
    ui.value.loading = false
  }
}

onMounted(() => { _entry() })
```

- Always use `try / catch / finally`, always reset the loading flag in `finally`.
- Go through `MyApiService` (`src/services/MyApiService.ts`) — it handles auth headers,
  the API base URL, and token refresh. Do not call `axios`/`fetch` directly in pages.
- Type API results with the interfaces in `src/interfaces/api/`.

## Server-driven forms (`_meta`)

API DTOs return a `_meta.fields.<field>` object describing each field's UI state (label,
validation, hints). Bind it straight onto Vuetify inputs so validation and labels come
from the server:

```vue
<v-text-field v-model="user.name"
              :label="user._meta.fields.name.label"
              :error="user._meta.fields.name.error"
              :error-messages="user._meta.fields.name.errorMessages"
              :hint="Array.isArray(user._meta.fields.name.hints) ? user._meta.fields.name.hints[0] : (user._meta.fields.name.hints ?? '')"
              :success="user._meta.fields.name.success"
              :success-messages="user._meta.fields.name.successMessages"></v-text-field>
```

After a save, the response `_meta.db` block reports what the database did (e.g.
`_meta.db.upserted`) — use it to distinguish "Created" from "Saved" and to redirect on
create. Prefer this metadata over hand-rolled client validation.

## Data tables

Use `<v-data-table>` with typed headers and slot templates for custom cells:

```ts
type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  { title: 'Name', align: 'start', sortable: true, value: 'name' },
  { title: '',     value: '_id',   align: 'end',   sortable: false },
]
```

```vue
<v-data-table :headers="headers" :items="users" :items-per-page="-1">
  <template #[`item.roles`]="{ value, item }">
    <v-chip v-for="role in value" :key="item._id + role" class="mr-1 mt-1">{{ role }}</v-chip>
  </template>
  <template #[`item._id`]="{ value }">
    <v-btn size="small" variant="tonal" color="primary" :to="'/user/' + value">Detail</v-btn>
  </template>
</v-data-table>
```

- Type headers from `VDataTable['$props']['headers']` so `align`/`value` stay valid.
- The trailing `_id` column is the standard edit-access column — a small tonal `Detail`
  button, never a bare router-link (see [`ui-patterns-crud.md`](ui-patterns-crud.md)).
- For server-side pagination/sorting, use the `ServerDataTable` model (`src/models/`).

## Notifications (snackbars)

There is **one** snackbar host, rendered in `App.vue` and fed by the UI store. Trigger
notifications through the store — never place `<v-snackbar>` in a page.

```ts
const uiStore = useUiStore()
uiStore.sendSnackbar({ color: 'success', message: 'Saved successfully' })

try { /* … */ } catch (e) {
  if (e instanceof Error) uiStore.sendErrorSnackbar(e)   // red, longer timeout
}
```

Snackbars queue automatically; `sendErrorSnackbar` uses the error color and a longer
timeout.

## Icons

Icons are **MDI SVG paths** imported by name from `@mdi/js` — tree-shakeable, no icon
font. The set is registered in `src/plugins/vuetify.ts` (`mdi-svg`).

```ts
import { mdiPlus, mdiAlert } from '@mdi/js'
```

```vue
<v-icon>{{ mdiPlus }}</v-icon>
<v-btn :prepend-icon="mdiAlert">Warning</v-btn>
<v-list-item :prepend-icon="mdiPlus" />
```

Never use `mdi-*` icon-font class names (`<v-icon>mdi-plus</v-icon>`) — they won't render.

## Typography (Material Design 3)

Vuetify 4 uses the Material Design 3 type scale. The old MD2 `text-*` classes were removed.
Use these class names:

| Purpose            | Class                    |
|--------------------|--------------------------|
| Hero / page title  | `text-display-large`     |
| Section heading    | `text-headline-large`    |
| Sub-heading        | `text-title-large`       |
| Body               | `text-body-large`        |
| Default body       | `text-body-medium`       |
| Secondary / hint   | `text-body-small`        |
| Buttons / chips    | `text-label-large`       |
| Overline           | `text-label-medium`      |

MD2 → MD3 mapping applied during the Vuetify 4 upgrade (for reference when porting old
markup): `text-h1→text-display-large`, `text-h2→text-headline-large`,
`text-body-1→text-body-large`, `text-body-2→text-body-medium`,
`text-subtitle-1→text-body-large`, `text-subtitle-2→text-title-small`,
`text-caption→text-body-small`, `text-button→text-label-large`,
`text-overline→text-label-medium`. Fonts (Open Sans body / Libre Caslon Text headings) are
configured in `src/styles/settings.scss`.

## Grid & spacing

- Layout with `<v-row>` / `<v-col>`; use `no-gutters` to remove gutters and `cols="auto"`
  for content-width columns.
- Use Vuetify spacing utilities (`ma-*`, `pa-*`, `mr-2`, `mt-1`, …) rather than custom CSS.
- Use responsive display helpers (`hidden-sm-and-down`, `d-md-none`, `d-print-none`) for
  responsive and print behavior.

## Theme & color

- The theme is pinned to **light** in `src/plugins/vuetify.ts` (Vuetify 4's new default is
  `system`). Change `defaultTheme` there if an app wants OS-driven theming.
- Reference semantic colors by name: `primary`, `success`, `warning`, `error`. Color
  variations (`lighten`/`darken`) are generated via the theme `variations` config.
- Buttons no longer force UPPERCASE (MD3). Add `class="text-uppercase"` only if a specific
  design requires it.

## Routing & access control

Routes are file-based (`src/pages/**`). Declare auth requirements in a page's `<route>`
block; the global guard in `src/router/index.ts` enforces them:

```vue
<route lang="json">
{ "meta": { "requiresAuth": true, "requiredRoles": ["User.Read", "User.Write"] } }
</route>
```

- Put role strings in `src/constants.ts` (`ROLE_*`) and reference those constants.
- Add top-level menu entries in `src/router/navigation.ts`; the AppBar renders them and
  hides items the user cannot access via `canViewNavigationItem()`.

## Do / Don't quick reference

| Do                                                    | Don't                                          |
|-------------------------------------------------------|------------------------------------------------|
| `uiStore.sendSnackbar(...)`                           | Put `<v-snackbar>` in a page                   |
| `import { mdiPlus } from '@mdi/js'`                   | `<v-icon>mdi-plus</v-icon>` (icon font)        |
| `MyApiService.get(...)`                               | Call `axios`/`fetch` directly in a page        |
| `text-body-small` (MD3)                               | `text-caption` (removed in Vuetify 4)          |
| `<v-skeleton-loader>` for loading                     | Blank screen while loading                     |
| Gate actions with `hasRole(constants.ROLE_*)`         | Hard-code role strings inline                  |
| One `<v-app>` (the layout)                            | A second `<v-app>` inside a page               |
