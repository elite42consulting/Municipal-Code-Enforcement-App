# Standard UI Patterns: Basic CRUD Screens

This document is the **binding standard** for how CRUD (list / view / edit / delete) screens are
built in apps created from this template. It was derived from `gcgov/bridge-app`, the reference
implementation of these patterns, and mirrors the standard maintained in `gcgov/dmr-app`. Every new
entity screen must follow these patterns unless the user explicitly asks for something different. Do
not invent alternative layouts, alternative edit affordances, or alternative delete flows.

Reference implementations **in this repo** (keep these conforming — they are the canonical examples):

| Concern | File |
|---|---|
| Sub app-bar (page toolbar) component | `src/components/page-toolbar.vue` |
| List page | `src/pages/user/index.vue` |
| Detail page (view/edit/delete) | `src/pages/user/[id].vue` |
| UI state model (loading/editing/saving/removing flags) | `src/models/UiState.ts` |
| Snackbars | `src/store/ui.store.ts` (`sendSnackbar`, `sendErrorSnackbar`) |
| Server-driven table paging model | `src/models/ServerDataTable.ts` |

---

## 1. Page anatomy

Every routed page renders, in order:

1. `<page-toolbar>` — the sticky sub app-bar. **All page-level action controls live here**, never in
   the page body.
2. `<v-container>` — the page body (loading skeleton → error alert → content).
3. A `<route lang="json">` block with `requiresAuth` and `requiredRoles`.

```vue
<template>
  <page-toolbar :title="title">
    <!-- page action buttons go here (right-aligned) -->
  </page-toolbar>

  <v-container>
    <!-- body -->
  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["Widget.Read", "Widget.Write"]
}
}
</route>
```

### `page-toolbar` API (`src/components/page-toolbar.vue`)

| Prop | Type | Use |
|---|---|---|
| `title` | `string` (required) | Page title. Lists use the plural entity name ("Widgets"); detail pages use a ref holding the record's display name. |
| `back-to` | `string` | Renders a chevron-left button routing to this path. Use on detail pages to return to the list. |

The default slot renders after a `v-spacer`, so buttons are right-aligned. The toolbar is
position-sticky (`position-sticky top-0`, `z-index: 900`) — do not add per-page toolbars or wrap
pages in extra `v-app-bar`s, and do not change the toolbar's sticky CSS.

### Icons

Always SVG path constants from `@mdi/js` (`import {mdiPencil} from "@mdi/js"`), rendered via
`<v-icon>{{ mdiPencil }}</v-icon>` or `:icon="mdiPencil"`. Never icon font strings.

### Role gating

Every mutating control is wrapped in a role check against the write role from `src/constants.ts`,
combined with the load state, e.g.
`v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_WIDGET_WRITE)"`.
Route access itself is declared in the `<route>` meta block.

---

## 2. List page standard

Toolbar controls: the **Add button** is the only standard mutating control on a list page.

- `color="primary"`, `small`, `:to="'/widget/new'"`, `mdiPlus` icon followed by an `Add Widget` label.
- Gated on load state + write role (see above).
- Optional non-mutating controls (e.g. a filter-reset icon button: `variant="text" size="small"
  color="primary"` wrapped in a `v-tooltip`) may precede it.

Body states, in order: `v-skeleton-loader type="table"` while loading → `v-alert type="warning"
:icon="mdiAlert"` with the load error → the data table.

Data table **edit access** (this is the standard "edit button" for tables):

- The **last** header is the edit-access column: `{ title: '', value: '_id', align: 'end', sortable: false }`.
- `#item._id` renders a **small tonal button** labeled `Detail` routing to the entity detail page:

  ```vue
  <template #[`item._id`]="{ value }">
    <v-btn size="small" variant="tonal" color="primary" :to="'/widget/' + value">Detail</v-btn>
  </template>
  ```

  Never a bare router-link. Rows do NOT get pencil/edit icon buttons, row-click navigation, or
  inline editing.
- `#header._id` is left empty on page-level tables (the Add button is already in the toolbar).
- Client-side tables use `:items-per-page="-1"`. Tables over server-paged collections use
  `v-data-table-server` wired to a `ServerDataTable` model instead (`:items-length`,
  `@update:options="serverDataTable.updateValues"`), with the same `_id` edit-access column.

Full template (replace `widget`/`Widget` with the entity):

```vue
<script setup lang="ts">
import {onMounted, Ref, ref} from "vue"
import {mdiAlert, mdiPlus} from "@mdi/js";
import IWidget from "@/interfaces/api/IWidget";
import UiState from "@/models/UiState";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";
import type {VDataTable} from 'vuetify/components'
import MyApiService from "@/services/MyApiService";

const ui: Ref<UiState> = ref(new UiState())
const userStore = useUserStore()

const title: string = 'Widgets'
let widgets: Ref<IWidget[]> = ref([])

type ReadonlyHeaders = VDataTable['$props']['headers']
const headers: ReadonlyHeaders = [
  {
    title: 'Name',
    align: 'start',
    sortable: true,
    value: 'name'
  },
  {
    title: '',
    value: `_id`,
    align: 'end',
    sortable: false
  }
]

const _entry = async () => {
  ui.value.loading = true;

  try {
    let apiResponse = await MyApiService.get('/widget?limit=10000');
    widgets.value = await apiResponse.json();
  }
  catch (e: unknown) {
    ui.value.loadingError.error = true
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Error getting widgets'
    }
  }
  finally {
    ui.value.loading = false;
  }
}

onMounted((): void => {
  _entry()
})
</script>

<template>
  <page-toolbar :title="title">
    <v-btn color="primary" small to="/widget/new" v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_WIDGET_WRITE)">
      <v-icon>{{ mdiPlus }}</v-icon>
      Add Widget
    </v-btn>
  </page-toolbar>


  <v-container>
    <v-skeleton-loader v-if="ui.loading" type="table"></v-skeleton-loader>

    <v-alert v-else-if="!ui.loading && ui.loadingError.error" :text="ui.loadingError.errorMessage" type="warning" :icon="mdiAlert"></v-alert>

    <v-data-table v-else :headers="headers" :items="widgets" :items-per-page="-1">
      <template #[`item._id`]="{ value }">
        <v-btn size="small" variant="tonal" color="primary" :to="'/widget/' + value">Detail</v-btn>
      </template>
      <template #[`header._id`]>

      </template>
    </v-data-table>
  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["Widget.Read", "Widget.Write"]
}
}
</route>
```

---

## 3. Detail page standard (view / edit / save / delete)

Detail pages are **view-first**: fields render disabled until the user clicks Edit. There are no
separate "edit pages", no edit modals, and no always-editable forms.

Toolbar controls (the standard app-bar control set), inside ONE gate template
(`<template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(...WRITE)">`):

| Control | Markup rules |
|---|---|
| Edit | `<v-btn @click="edit" v-if="!ui.editing && !ui.saving">` with `mdiPencil` icon + `Edit` label. |
| Save | `<v-btn @click="save" v-if="widget && (ui.editing || ui.saving)" :loading="ui.saving">` with `mdiContentSave` icon + `Save` label. Edit and Save are mutually exclusive — they swap in place. |
| Delete | Icon-only, red, **opens the confirm dialog** — it never deletes directly — and carries a **tooltip** naming what will be deleted: |

```vue
<v-btn icon color="red" :loading="ui.removing" @click="ui.removeDialog = true">
  <v-icon :icon="mdiTrashCan"></v-icon>
  <v-tooltip activator="parent" location="bottom">Delete widget</v-tooltip>
</v-btn>
```

Delete confirmation is a `v-dialog` bound to `ui.removeDialog` containing a `v-card`
(`title="Delete Widget?"`, `max-width="350"`, `class="mx-auto"`) whose text explains the
consequences, with `Cancel` and a red `Delete` button (`:prepend-icon="mdiTrashCan"`,
`:loading="ui.removing"`) that calls `remove()`. Never use `window.confirm`.

**Every delete affordance anywhere in the app** — toolbar deletes, row deletes inside editors,
attachment deletes, labeled delete/clear buttons — must (a) carry a `v-tooltip`
(`activator="parent" location="bottom"`) naming what will be deleted, and (b) route through a
confirm dialog. Nothing is ever deleted directly on click. Destructive-adjacent labeled buttons
(e.g. "Clear") get the same tooltip treatment.

Lifecycle and behavior:

- `_entry()` runs on mount and on `route.params` change: `ui.reset()`, load the record, set the
  toolbar title from the record; `id == 'new'` starts with `ui.editing = true`.
- `save()`: set `saving`, POST the record, replace local state with the response. If the API
  reports an upsert (`_meta.db.upserted > 0`), `router.replace('/widget/' + newId)` and announce
  "Created successfully", else "Saved successfully" via `uiStore.sendSnackbar({color:'success'})`.
  On failure re-enter edit mode and `uiStore.sendErrorSnackbar(e)`.
- `remove()`: skip the API call when `id == 'new'`; on success send a `warning` snackbar
  ("Removed successfully") and `router.push` back to the list; on failure `sendErrorSnackbar`.
- Fields: while loading render a disabled loading placeholder of the same input type; loaded fields
  bind `:disabled="!ui.editing"` and take `label`/`error`/`error-messages`/`hint`/`success`/
  `success-messages` from the API metadata `widget._meta.fields.<field>` (see `IMetaField`).

Full template:

```vue
<script setup lang="ts">
import {onMounted, ref, Ref, watch} from "vue";
import {mdiAlert, mdiContentSave, mdiPencil, mdiTrashCan} from "@mdi/js";
import MyApiService from "@/services/MyApiService";
import IWidget from "@/interfaces/api/IWidget";
import {RouteLocationNormalizedLoaded, useRoute, useRouter} from "vue-router";
import UiState from "@/models/UiState";
import {useUiStore} from "@/store/ui.store";
import * as constants from "@/constants";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//configuration
const router = useRouter()
const route: RouteLocationNormalizedLoaded<'/widget/[id]'> = useRoute('/widget/[id]')
const uiStore = useUiStore()
const userStore = useUserStore()

let id: string = route.params.id as string

//data
const ui: Ref<UiState> = ref(new UiState())
const title: Ref<string> = ref('Loading Widget')
let widget: Ref<IWidget | undefined> = ref(undefined)

//lifecycle
watch(
  () => route.params,
  async () => {
    id = route.params.id as string
    _entry()
  },
  {deep: true}
)

onMounted((): void => {
  _entry()
})

const _entry = async () => {
  ui.value.reset()
  ui.value.loading = true

  try {
    const apiResponse = await MyApiService.get('/widget/' + id);
    widget.value = await apiResponse.json();
    title.value = widget.value?.name ?? '';
    if (id == 'new') {
      ui.value.editing = true
    }
  } catch (e: unknown) {
    ui.value.loadingError.error = true;
    if (e instanceof Error) {
      ui.value.loadingError.errorMessage = e.message
    }
    else {
      ui.value.loadingError.errorMessage = 'Failed to load widget'
    }
  } finally {
    ui.value.loading = false
  }
}

const edit = async () => {
  ui.value.editing = true
}
const save = async () => {
  ui.value.saving = true
  ui.value.editing = false
  try {
    //PROGRAM - do save
    let apiResponse = await MyApiService.post('/widget/' + widget.value?._id, widget.value);
    const apiResponseData: IWidget = await apiResponse.json()
    widget.value = apiResponseData;

    let messageType = 'Saved';
    if ((apiResponseData?._meta?.db?.upserted ?? 0) > 0) {
      messageType = 'Created';
      router.replace('/widget/' + apiResponseData._id)
    }
    let message = messageType + ' successfully';

    uiStore.sendSnackbar({
      message: message,
      color: 'success',
    })

  } catch (e: unknown) {
    ui.value.editing = true
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({
        message: 'Failed to save',
        color: 'error'
      })
    }
  } finally {
    ui.value.saving = false
  }
}
const remove = async () => {
  ui.value.removing = true

  try {
    //PROGRAM - do remove (an unsaved 'new' record has nothing to delete server side)
    if (id != 'new') {
      await MyApiService.delete('/widget/' + widget.value?._id);
    }

    //UI - message
    uiStore.sendSnackbar({
      message: 'Removed successfully',
      color: 'warning'
    })

    router.push('/widget')

  } catch (e: unknown) {
    ui.value.removing = false
    if (e instanceof Error) {
      uiStore.sendErrorSnackbar(e)
    }
    else {
      uiStore.sendSnackbar({
        message: 'Failed to remove',
        color: 'error'
      })
    }
  }

}
</script>

<template>
  <page-toolbar :title="title" back-to="/widget">
    <template v-if="!ui.loading && !ui.loadingError.error && userStore.user?.hasRole(constants.ROLE_WIDGET_WRITE)">
      <v-btn @click="edit" v-if="!ui.editing && !ui.saving">
        <v-icon>{{ mdiPencil }}</v-icon>
        Edit
      </v-btn>
      <v-btn @click="save" v-if="widget && (ui.editing || ui.saving)" :loading="ui.saving">
        <v-icon>{{ mdiContentSave }}</v-icon>
        Save
      </v-btn>
      <v-btn icon color="red" :loading="ui.removing" @click="ui.removeDialog = true">
        <v-icon :icon="mdiTrashCan"></v-icon>
        <v-tooltip activator="parent" location="bottom">Delete widget</v-tooltip>
      </v-btn>
    </template>
  </page-toolbar>


  <v-container>
    <v-dialog v-model="ui.removeDialog">
      <template v-slot:default>
        <v-card title="Delete Widget?" max-width="350" class="mx-auto">
          <v-card-text>
            Delete this widget from the system?
          </v-card-text>

          <v-card-actions>
            <v-btn @click="ui.removeDialog=false">Cancel</v-btn>
            <v-btn @click="remove" :prepend-icon="mdiTrashCan" color="red" :loading="ui.removing">Delete</v-btn>
          </v-card-actions>
        </v-card>
      </template>
    </v-dialog>

    <v-alert v-if="!ui.loading && ui.loadingError.error"
             :text="ui.loadingError.errorMessage"
             type="warning"
             :icon="mdiAlert"></v-alert>

    <div v-if="!ui.loadingError.error">

      <v-list dense subheader>
        <v-list-item>
          <v-text-field v-if="ui.loading" disabled loading></v-text-field>
          <v-text-field v-else-if="widget"
                        v-model="widget.name"
                        :disabled="!ui.editing"
                        :label="widget._meta.fields.name.label"
                        :error="widget._meta.fields.name.error"
                        :error-messages="widget._meta.fields.name.errorMessages"
                        :hint="Array.isArray(widget._meta.fields.name.hints) ? widget._meta.fields.name.hints[0] : (widget._meta.fields.name.hints ?? '')"
                        :success="widget._meta.fields.name.success"
                        :success-messages="widget._meta.fields.name.successMessages"></v-text-field>
        </v-list-item>
      </v-list>

    </div>
  </v-container>
</template>


<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": ["Widget.Read", "Widget.Write"]
}
}
</route>
```

---

## 4. Embedded / reusable entity tables

When an entity table is embedded in another page (e.g. a child-record table on a detail page) or
extracted into a reusable component under `src/components/`:

- Keep the identical trailing `_id` edit-access column with the small tonal `Detail` button.
- Since there is no page toolbar owning an Add button for it, `#header._id` renders a role-gated
  add **icon** button instead:

```vue
<template #[`header._id`]="{ }">
  <v-btn variant="text"
         size="small"
         color="primary"
         :to="'/widget/new'"
         v-if="userStore.user?.hasRole(constants.ROLE_WIDGET_WRITE)"
         :icon="mdiPlus"></v-btn>
</template>
```

- `#no-data` renders the labeled Add button (same markup as the list-page toolbar Add button) so an
  empty table still offers the create path.
- Compact inline tables (short reference lists inside panels) may hide chrome with empty
  `<template #headers></template>` and `<template #bottom></template>`.
- Pass parent context via props (e.g. `structureId`-style filters) and pre-fill the create route
  with query params (`'/widget/new?parentId=' + props.parentId`) rather than inventing inline
  creation UIs.

### Inline row deletes inside an editing session

Detail pages sometimes edit embedded arrays of a record (child rows, key/value rows, column
definitions). Removing such a row is still a delete and follows the same rules:

- The row's delete control is a `variant="text"` icon button with `mdiTrashCanOutline`, rendered
  **only while `ui.editing`**, and carries a `v-tooltip` (`activator="parent" location="bottom"`)
  naming the row being removed (e.g. "Remove limit set").
- Clicking it never splices directly. It records the pending target (e.g. a
  `pendingRemoval: Ref<{ kind: string; index: number; label: string } | null>`) and opens a shared
  confirm `v-dialog` (same shape as the delete-confirmation dialog). The `splice` happens only in
  the dialog's confirm handler.
- The dialog text names the row and notes that the removal is applied when the record is saved
  (embedded rows persist via the parent record's Save).

---

## 5. Do / Don't summary

Do:

- Put every page-level action (Add/Edit/Save/Delete) in `page-toolbar`'s slot, gated by load state
  and write role.
- Swap Edit ↔ Save in place; bind `:loading` on Save/Delete to `ui.saving`/`ui.removing`.
- Confirm every delete through a confirm dialog (`ui.removeDialog` for record deletes, a
  `pendingRemoval` dialog for inline row deletes) and give every delete/clear affordance a
  `v-tooltip` naming what it deletes.
- Give every entity table the trailing `_id` column with the small tonal `Detail` button
  (`v-btn size="small" variant="tonal" color="primary"`).
- Use `UiState` for page state and `uiStore.sendSnackbar`/`sendErrorSnackbar` for outcomes.

Don't:

- Don't add pencil/edit icon buttons, delete buttons, or click-to-edit behavior to table rows.
- Don't render bare router-links as table row actions.
- Don't build modal/dialog editors for entities (dialogs are only for delete confirmation,
  force-save/conflict confirmations, and similar confirmations).
- Don't place Save/Edit/Delete buttons in the page body, cards, or footers.
- Don't use `window.confirm`/`window.alert`, icon-font icon names, or hand-rolled toolbars.
