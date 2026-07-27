# Code Enforcement UI — implementation plan

How the front end for the [code enforcement API](https://github.com/elite42consulting/municipal-code-enforcement-api)
gets built, in order. Phase 1 is in this repo already; phases 2–6 are the proposal being put
up for review.

The API is the source of truth for the domain — see its `docs/data-model.md` for the model
and `app/router.php` for the endpoint list. This document only covers the screens.

- [Scope and current status](#scope-and-current-status)
- [Ground rules](#ground-rules)
- [Route map](#route-map)
- [Phase 1 — configuration CRUD (built)](#phase-1--configuration-crud-built)
- [Phase 2 — complaint intake and triage](#phase-2--complaint-intake-and-triage)
- [Phase 3 — case management](#phase-3--case-management)
- [Phase 4 — fines and clerk payments](#phase-4--fines-and-clerk-payments)
- [Phase 5 — officer dashboard](#phase-5--officer-dashboard)
- [Phase 6 — reports and audit log](#phase-6--reports-and-audit-log)
- [Cross-cutting work](#cross-cutting-work)
- [Open questions and API gaps](#open-questions-and-api-gaps)
- [Sequencing](#sequencing)

---

## Scope and current status

| Area | Screens | Status |
|---|---|---|
| Municipalities | list, detail (identity, defaults, mailing address, letterhead, letter templates, staff) | **built** |
| Properties | list (with town filter), detail (view/edit) | **built** |
| Users | list, detail (account, towns, roles) | **built** |
| Home | role-aware launcher | **built** (placeholder for the officer dashboard) |
| Complaints | list, detail, triage | phase 2 |
| Cases | list, detail (timeline + workflow actions), inspection capture, letter issuance | phase 3 |
| Fines | list, detail, record payment, void | phase 4 |
| Officer dashboard | reinspection-due + active work queue | phase 5 |
| Monthly report / audit log | report viewer + PDF, admin audit list | phase 6 |
| Public tip form / public case lookup | unauthenticated surface | out of scope — see [Open questions](#open-questions-and-api-gaps) |

"Core CRUD configuration pages" — the reference data an installation needs before any case
work can happen — is what phase 1 delivers. Everything after it is workflow, not CRUD, and
needs the deviations called out per phase below.

## Ground rules

[`ui-patterns-crud.md`](ui-patterns-crud.md) is binding for every list/detail screen and
[`ui-standards.md`](ui-standards.md) for everything else. In particular, every screen built
here follows: page actions live only in `page-toolbar`; detail pages are view-first with Edit
swapping in place for Save; every delete routes through a confirm dialog and carries a
tooltip naming what it deletes; tables end in the `_id` column with a small tonal `Detail`
button; loading is a `v-skeleton-loader` and load failure is an inline `v-alert`; outcomes go
through `uiStore.sendSnackbar` / `sendErrorSnackbar`; icons are `@mdi/js` SVG paths.

Three points where this app's shape needs a decision beyond the standard:

**Role gating is AND-ed.** The router guard calls `AuthUser.hasAllRoles()`, so a `<route>`
block listing two roles demands *both*. Each page therefore declares the single role that
page needs (`CodeEnforcement.Admin` for municipality config, `CodeEnforcement.Officer` for
property/case work, `CodeEnforcement.Clerk` for fine payment), and mutating controls are
additionally gated with `hasRole()` per the standard.

**A role is necessary but not sufficient.** The API's `policy` service scopes officers and
clerks per municipality via `municipality.officerUserIds` / `clerkUserIds`. The app cannot
predict that from the JWT alone, so a control gated on `ROLE_OFFICER` can still draw a 403
for a town the user is not assigned to. Those 403s surface as error snackbars; the app does
not try to mirror the server's scoping rules.

**Workflow is not CRUD.** A case's `status` is owned by the API's FSM and moves only through
`POST /case/{id}/event/{event}`. Case screens therefore get a second class of control beyond
Edit/Save/Delete — workflow action buttons — specified in [phase 3](#phase-3--case-management).

## Route map

```
/                              home / officer dashboard      (authenticated)
/complaint                     complaint list                (Officer)      phase 2
/complaint/[id]                complaint detail + triage     (Officer)      phase 2
/case                          case list                     (Officer)      phase 3
/case/[id]                     case detail + timeline        (Officer)      phase 3
/case/new                      open a case                   (Officer)      phase 3
/fine                          fine list                     (Clerk)        phase 4
/fine/[id]                     fine detail + payments        (Clerk)        phase 4
/property                      property list                 (Officer)      built
/property/[id]                 property detail               (Officer)      built
/municipality                  municipality list             (Admin)        built
/municipality/[id]             municipality detail           (Admin)        built
/user                          user list                     (User.*)       built
/user/[id]                     user detail                   (User.*)       built
/report/monthly                monthly council report        (Officer)      phase 6
/audit-log                     workflow audit trail          (Admin)        phase 6
```

Menu entries live in `src/router/navigation.ts` and stay **flat**: the AppBar hides a nav item
unless `canViewNavigationItem()` finds a route whose path matches it, so a group parent with
no route of its own never renders. New sections are added to that list as their screens land.

## Phase 1 — configuration CRUD (built)

### Municipalities — `/municipality`, `/municipality/[id]` (`CodeEnforcement.Admin`)

The tenant record, and the largest form in the app. The detail page is one view-first record
with sections: identity (name, code, active), defaults (`defaultCurePeriodDays`,
`fineDefaultAmount`), mailing address, letterhead (signature, contact, accent color), letter
templates, and staff.

Letter templates are an embedded array edited inline, per §4 of the CRUD standard: rows are
appended with an Add Template button that only appears while editing, and a row's delete is a
text trash icon that records a `pendingRemoval` and opens a shared confirm dialog — the
`splice` happens only on confirm, and the dialog says the removal persists with Save. Rows the
app appends client side carry a neutral `_meta` block (`MetaField` in `IMetaField.ts`) so the
inputs bind `_meta.fields.<field>` uniformly instead of branching on whether a row is new.

Staff assignment (`officerUserIds` / `clerkUserIds`) is a pair of multi-select autocompletes
over `GET /user`. That is a **secondary** load in its own try/catch: an admin without
`User.Read` still gets the whole page, just with ids instead of names in the pickers.

Save posts the whole record to `POST /municipality/{_id}`, which is admin-only. The API also
exposes `PUT /municipality/{_id}/letter-template/{type}` for the officer-editable path — not
wired up, see [Open questions](#open-questions-and-api-gaps).

### Properties — `/property`, `/property/[id]` (`CodeEnforcement.Officer`)

Properties are **resolver-owned**: `propertyResolver::resolve()` geocodes an address during
complaint triage or case creation and either reuses or creates the record. The API has no
`GET /property/new` branch and no `DELETE /property` route, so the property screens are
deliberately view/edit only — the list has no Add button and the detail page has no Delete
control or confirm dialog.

The detail page splits fields by who owns them: the address as entered (`displayAddress`),
`taxAccountId` and `parcelNotes` are editable; `formattedAddress`, `normalizedAddress`,
`googlePlaceId`, `geo` and `geocodeStatus` are rendered read-only because the geocoder writes
them. `municipalityId` is shown read-only for the same reason — retenanting a property is a
merge/admin operation, not a form edit.

The list carries a municipality filter (`GET /property?municipalityId=…`, which the API
intersects with the caller's visible towns) and a toolbar reset button.

### Users — `/user`, `/user/[id]` (`User.Read` + `User.Write`)

The framework user-crud screens extended with the code-enforcement fields: `firstName` /
`lastName` (the server derives `name` from them on save, so `name` renders disabled with a
hint saying so), `jobTitle`, `workPhone`, and a `municipalityIds` picker. The role switches
list `constants.ALL_ROLES` — the four `CodeEnforcement.*` roles plus the two framework
`User.*` roles.

`municipalityIds` records which towns a user belongs to; the *authoritative* officer/clerk
grant is on the municipality record, so the field's hint points there. Two places writing
related state is a wart — see [Open questions](#open-questions-and-api-gaps).

## Phase 2 — complaint intake and triage

The entry point for everything else: a tip becomes a property, and usually a case.

**`/complaint` (list, `CodeEnforcement.Officer`)** — `GET /complaint?status=&municipalityId=`.
Columns: submitted, status chip, address as reported, description excerpt, reporter, `_id`
Detail. Default filter `status=new` with a status select plus the town filter; a filter-reset
icon button precedes nothing else in the toolbar, because a complaint cannot be created from
the app (the public surface writes them). No Add button.

**`/complaint/[id]` (detail)** — read-only fields (complaints are never edited): reported
address, description, reporter name/email/phone, submitted at, source ip, and — once triaged
— links to the resolved property and linked case.

Triage is the only action, and it is not a Save. Toolbar carries two controls, both gated on
`ROLE_OFFICER` and both hidden once `status` is `linked` or `dismissed`:

- **Triage** — opens a dialog collecting `violationType`, POSTs
  `{dismiss: false, violationType}` to `/complaint/{id}/triage`, then routes to the returned
  `case._id`. This is a confirmation dialog for an irreversible action (it creates a property
  and a case), which is within what the standard allows dialogs for.
- **Dismiss** — a red icon button with a tooltip, opening a confirm dialog, POSTing
  `{dismiss: true}`.

The triage response is `{complaint, case}`, not a bare model, so it does not go through the
standard `_meta.db.upserted` save path.

## Phase 3 — case management

The biggest phase and the heart of the app. Two new UI concepts land here.

**`/case` (list, `CodeEnforcement.Officer`)** — `GET /case?status=&municipalityId=&propertyId=`,
sorted by `openedAt` desc. Columns: case number, status chip, property address, violation
type, opened, cure due (with an overdue treatment when `curePeriodDueAt` is past on an open
case), last action, `_id` Detail. Add Case button → `/case/new`.

**`/case/new`** — the create path needs a property *first*, because `POST /case/{_id}`
requires `municipalityId` + `propertyId`. Rather than invent an inline creation UI, the page
takes them from query params (`/case/new?propertyId=…&municipalityId=…`) the way §4 of the
standard prescribes, and the property detail page grows an "Open Case" toolbar button that
pre-fills them. Reaching `/case/new` without a property shows a property picker before the
form. `caseNumber` and `assignedOfficerId` are filled by the API on create.

**`/case/[id]` (detail)** — one `GET /case/{id}` returns the whole aggregate. Layout:

1. *Header card* — case number, status chip, property (link), assigned officer, opened /
   closed / cure-due dates.
2. *Editable fields* — `violationType`, `summary`, `assignedOfficerId`. These go through the
   normal view-first Edit → Save → `POST /case/{_id}` path. `status` is **not** here.
3. *Timeline* — `inspections[]` and `actions[]` merged and sorted by time, rendered as a
   `v-timeline`. Letter actions get a Download Letter button
   (`GET /case/{id}/action/{actionId}/letter`); inspections show notes, outcome, and photo
   thumbnails (`GET /case/{id}/inspection/{inspectionId}/photo/{fileId}`). The timeline is
   append-only and never editable.
4. *Fines* — an embedded table over `fineIds[]` following §4 (trailing `_id` column, small
   tonal Detail button to `/fine/{id}`).

**Workflow actions** are the new control class. They sit in the page toolbar in a single
`Actions` menu (a `v-menu` of `v-list-item`s), rendered only when the user has `ROLE_OFFICER`
and the case is loaded. Each item opens a dialog collecting that event's payload, then POSTs
`/case/{id}/event/{event}` and replaces local state with the response:

| Action | Event | Dialog collects |
|---|---|---|
| Record Inspection | `inspect` (via `POST /case/{id}/inspection`) | notes, outcome, photo files |
| Issue Notice | `issueNotice` | `letterType` (courtesy / ordinance), `cureDays`, `deliveryMethod`, `certifiedTrackingNumber`, `ownerEmail`, notes |
| Issue Warning | `issueWarning` | `cureDays`, `deliveryMethod`, tracking, `ownerEmail`, notes |
| Issue Violation | `issueViolation` | `cureDays`, `fineAmount`, `courtDate`, `deliveryMethod`, tracking, `ownerEmail`, notes |
| Close Case | `close` | notes |
| Reopen | `reopen` | — |

Which items are enabled follows the FSM's own permissiveness — `inspect` from any open
status, `close` from any open status, `reopen` only from `closed`, and the issue events from
the statuses `caseWorkflow` allows. That mapping is duplicated client side purely to disable
buttons; the API stays the authority and a rejected transition surfaces as an error snackbar.

Two things the officer needs that are not events: **Court Report**, a toolbar download button
hitting `GET /case/{id}/court-report`, and the letter downloads in the timeline.

Note that PDF generation and owner emails are fire-and-forget effects on the API side — the
transition succeeds before the PDF exists. The letter download button therefore has to
tolerate a not-yet-rendered PDF (404 → "letter is still generating, try again shortly")
rather than assuming a letter action always has a downloadable file.

Inspection capture is the app's only multipart upload (`photos[]` plus `notes` / `outcome` as
form fields) — see [Cross-cutting work](#cross-cutting-work).

## Phase 4 — fines and clerk payments

**`/fine` (list, `CodeEnforcement.Clerk`)** — `GET /fine?status=&municipalityId=`. Columns:
issued, case (link), property, amount, paid, balance, status chip, `_id` Detail. Default
filter `status=open` — "open fines for my town" is the clerk's actual daily query. No Add
button: fines are created by the `issueViolation` transition.

**`/fine/[id]` (detail)** — read-only fine fields plus a payments table (`payments[]`,
compact inline table per §4) and computed amount-paid / balance. Toolbar:

- **Record Payment** (`ROLE_CLERK`) — dialog collecting `amount`, `method`, `checkNumber`,
  `note`; POSTs `/fine/{id}/payment`; the API flips the fine to `paid` when the balance
  reaches zero, so the response replaces local state.
- **Void** (`ROLE_ADMIN`) — red icon button, tooltip, confirm dialog, `POST /fine/{id}/void`.
  It is destructive-adjacent, so it gets the full delete treatment even though nothing is
  deleted.

Fine fields themselves are not editable — the API exposes no fine save route.

## Phase 5 — officer dashboard

Replaces the launcher at `/`. One call, `GET /case/dashboard`, returns
`{reinspectionDue[], active[]}` — cases whose cure period has lapsed, and everything else
still open, both already scoped to the officer's towns.

Two sections, reinspection-due first and visually distinct (warning-colored), each a table
following the standard's `_id` Detail column. A count summary at the top and, for a user with
no code enforcement roles, the same informational alert the launcher shows today. This is the
mechanism that makes cases get followed up, so it earns the home route.

## Phase 6 — reports and audit log

**`/report/monthly` (`CodeEnforcement.Officer`)** — municipality + month pickers, then
`GET /report/monthly` for the on-screen stats and row table, and a Download PDF toolbar button
for `GET /report/monthly/pdf`. `municipalityId` is required by the API, so the page picks the
user's first town by default.

**`/audit-log` (`CodeEnforcement.Admin`)** — a server-paged table over `GET /audit-log`
(`entityId` filter): actor, entity, event, from → to, at. Read-only; no detail page is worth
building unless `payloadJson` needs a viewer.

## Cross-cutting work

Roughly in the order it becomes blocking.

1. **Generated API interfaces.** `src/interfaces/api/*.ts` is currently hand-written from the
   PHP models. The API generates `app/interfaces/api/IApiInterfaces.ts` from the same models
   (`app\cli\local.bat /cli/typescript`). Once someone can run that against a live install,
   diff it against these files and switch to the generated module as the source of truth —
   the hand-written ones exist so the app compiles before that is possible, and they will
   drift.
2. **File downloads.** Four endpoints return `controllerFileBase64EncodedContentResponse`
   (municipality logo, case photo, letter PDF, court report, monthly report PDF). Confirm
   whether the framework renderer emits a decoded binary body or a JSON envelope carrying
   `base64EncodedContent`, then write **one** download helper in `src/services/` and use it
   everywhere. Do not hand-roll per page.
3. **Multipart uploads.** Inspection photos and the municipality logo both need multipart
   POSTs through `MyApiService`. Confirm `@gcgov/apiservice` supports a `FormData` body; if
   not, that is a small addition to `MyApiService` rather than a raw `fetch` in a page.
4. **Municipality context.** Nearly every list takes a `municipalityId` filter, and every
   officer works a fixed set of towns. Add a small Pinia store holding the selected town
   (persisted) and a picker in the AppBar, so the filter is chosen once rather than per page.
   Phase 1 uses a per-page filter; migrate those pages when the store lands.
5. **Server-side paging.** Every list is currently `?limit=10000` + a client-side
   `v-data-table`, which is what the standard prescribes for reference data. Cases, fines and
   properties will outgrow it. Switch those to `v-data-table-server` + the `ServerDataTable`
   model; the API already returns `X-Total-Count` / `X-Page-Count` headers on every paged
   response, which is what `MyApiService.getForTable()` reads.
6. **Dates.** `date-fns` is already a dependency. Add one shared formatter for the API's
   ISO-8601 datetimes and one relative "overdue by N days" helper for cure periods, instead
   of formatting inline.
7. **Status vocabularies.** `src/constants.ts` mirrors the API's `\app\constants` enums as
   `IChoice[]` with display titles. Keep them in step when the API's enums change — the
   generated interfaces will not carry the enum values.
8. **Offline sync.** `dataSync.store.ts` and Dexie are wired but unused. Field inspection on a
   phone with no signal is the plausible case for it. Recommend leaving it off until an
   officer asks; enabling it means designing conflict handling for workflow transitions,
   which is not a small job.

## Open questions and API gaps

Things that need a decision, or an API change, before the phase that depends on them.

1. **`GET /property/new` is not routed.** The property controller's `getOne()` has no `'new'`
   branch (municipality's does), so the standard create flow cannot work for properties.
   Either add the branch, or keep properties resolver-created only — the current screens
   assume the latter. **Needed by:** any UI that creates a property directly.
2. **Officer letter-template editing.** `PUT /municipality/{_id}/letter-template/{type}` lets
   a municipality *officer* edit one template, but the full municipality save is admin-only,
   and the phase-1 page is a single admin-gated record save. If officers should maintain
   their own letter bodies, that wants its own officer-gated screen using the PUT.
3. **`user.municipalityIds` vs `municipality.officerUserIds` / `clerkUserIds`.** Two records
   describe the same relationship and nothing keeps them consistent; only the municipality
   side is authoritative for authorization. Decide whether `municipalityIds` is derived
   (drop it from the user form) or authoritative for something else, and document it.
4. **Municipality logo upload.** `POST /municipality/{_id}/logo` exists but the phase-1 page
   does not use it, pending the multipart decision in item 3 of cross-cutting work. The
   letterhead section shows every branding field except the logo today.
5. **Case ↔ fine linkage on the fine list.** The fine list wants the case number and property
   address, but `GET /fine` returns ids only. Either fetch cases separately and join client
   side (N+1 for a page of fines) or have the API denormalize `caseNumber` /
   `propertyAddress` onto the fine. Recommend the latter.
6. **Public surface.** `POST /public/tip` and `GET /public/case/lookup` are unauthenticated
   and CORS-scoped for embedding in a town's own website. They should almost certainly be a
   separate small bundle rather than routes inside this authenticated app, whose router guard
   and token refresh assume a signed-in user. Out of scope here; flagging it so it is not
   forgotten.
7. **Deployment tokens.** `.env.production`, `public/web-prod.config` and `.env` still carry
   `{prod_api_url}`, `{prod_app_url}`, `{prod_app_host_regex}`, `{api_client_id}`,
   `{app_microsoft_client_id}` and `{app_microsoft_tenant_id}`. Dev-critical tokens are
   filled; these need the real deployment values (or a `scripts/setup.ps1` run) before a
   production build.

## Sequencing

Phases 2 → 3 → 4 is the natural order because it follows a complaint through the system, and
each phase is independently shippable to an officer.

Two pieces of cross-cutting work should be pulled forward rather than done in phase order:
the **file download helper** and the **multipart upload path**, both of which phase 3 needs on
day one. The **municipality context store** is worth doing before phase 4, when the number of
town-filtered lists doubles.

Phase 5 (dashboard) depends only on phase 3 and is small; it can slot in early if officers
want the work queue before the full case screens are polished. Phase 6 is independent of
everything and can be done whenever.
