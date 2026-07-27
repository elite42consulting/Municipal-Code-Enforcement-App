# Code Enforcement UI — implementation plan

How the front end for the [code enforcement API](https://github.com/elite42consulting/municipal-code-enforcement-api)
gets built, in order. Phases 1–6 and the public surface are implemented; what remains is
listed under [Still open](#still-open).

The API is the source of truth for the domain — see its `docs/data-model.md` for the model
and `app/router.php` for the endpoint list. This document only covers the screens.

- [Scope and current status](#scope-and-current-status)
- [Ground rules](#ground-rules)
- [Route map](#route-map)
- [Phase 1 — configuration CRUD](#phase-1--configuration-crud)
- [Phase 2 — complaint intake and triage](#phase-2--complaint-intake-and-triage)
- [Phase 3 — case management](#phase-3--case-management)
- [Phase 4 — fines and clerk payments](#phase-4--fines-and-clerk-payments)
- [Phase 5 — officer dashboard](#phase-5--officer-dashboard)
- [Phase 6 — reports and audit log](#phase-6--reports-and-audit-log)
- [The public surface](#the-public-surface)
- [Cross-cutting work](#cross-cutting-work)
- [Still open](#still-open)

---

## Scope and current status

| Area | Screens | Status |
|---|---|---|
| Municipalities | list, detail (identity, defaults, mailing address, letterhead, letter templates, staff) | **built** |
| Properties | list (with town filter), detail (view/edit) | **built** |
| Users | list, detail (account, towns, roles) | **built** |
| Complaints | list, detail, triage | **built** |
| Cases | list, detail (timeline + workflow actions), inspection capture, letter issuance | **built** |
| Fines | list, detail, record payment, void | **built** |
| Officer dashboard | reinspection-due + active work queue, at `/` | **built** |
| Monthly report / audit log | report viewer + PDF, admin audit list | **built** |
| Public tip form / public case lookup | unauthenticated, town-branded, own layout | **built** |

"Core CRUD configuration pages" — the reference data an installation needs before any case
work can happen — is what phase 1 delivers. Everything after it is workflow, not CRUD, and
needs the deviations called out per phase below.

### API changes this required

The front end drove five additions to the API, all on the same branch:

| Change | Why |
|---|---|
| `GET /case/{id}` handles `_id == 'new'` | the standard create flow needs a blank record to bind, the way municipality already did |
| `GET /case/{id}/events` | returns the events `workflow::can()` allows right now, so the app enables action controls without duplicating the FSM |
| `POST /property/resolve` | opening a case at an address that arrived without a complaint; property identity stays resolver-owned |
| `GET /public/municipality[/{code}][/logo]` | town branding on the unauthenticated pages, as an allowlist projection keyed by `code` |
| `fine.caseNumber` + `fine.propertyAddress` | the clerk's fine list reads without loading every referenced case and property |

Plus two CORS corrections: `X-Request-Id` (which the api client sets on every request, making
cross-origin GETs non-simple) added to `Access-Control-Allow-Headers`, and preflight routes
for the public GET endpoints.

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
/                              officer dashboard             (authenticated)
/complaint                     complaint list                (Officer)
/complaint/[id]                complaint detail + triage     (Officer)
/case                          case list                     (Officer)
/case/[id]                     case detail + timeline        (Officer)
/case/new                      open a case                   (Officer)
/fine                          fine list                     (Clerk)
/fine/[id]                     fine detail + payments        (Clerk)
/property                      property list                 (Officer)
/property/[id]                 property detail               (Officer)
/municipality                  municipality list             (Admin)
/municipality/[id]             municipality detail           (Admin)
/user                          user list                     (User.*)
/user/[id]                     user detail                   (User.*)
/report/monthly                monthly council report        (Officer)
/audit-log                     workflow audit trail          (Admin)

/public/tip                    report a code concern         (unauthenticated, public layout)
/public/case                   case lookup                   (unauthenticated, public layout)
```

Menu entries live in `src/router/navigation.ts` and stay **flat**: the AppBar hides a nav item
unless `canViewNavigationItem()` finds a route whose path matches it, so a group parent with
no route of its own never renders. The `/public/*` routes are deliberately absent from that
list — they are linked from each town's own website, not navigated to from inside the app.

## Phase 1 — configuration CRUD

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
requires `municipalityId` + `propertyId`. Two ways in, both of which keep property identity
with the API's resolver:

- from the property detail page's **Open Case** toolbar button, which pre-fills
  `/case/new?propertyId=…&municipalityId=…` the way §4 of the standard prescribes;
- from the nav, where the page shows a town picker and an address field and calls
  `POST /property/resolve` — the API geocodes, reuses the existing property at that location
  if there is one, and creates it only if there is not.

`caseNumber` and `assignedOfficerId` are filled by the API on create. Save refuses until a
property is resolved, rather than posting a case the API would reject.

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

Which items appear comes from **`GET /case/{id}/events`**, added to the API for this: it runs
`constants::CASE_EVENTS` through the workflow engine's own `can()` — transition table *and*
officer guard — and returns what this actor may dispatch right now. The menu renders exactly
that list. The FSM is therefore never duplicated client side, and a clerk viewing a case sees
no Actions menu at all rather than one full of buttons that would 403. The list is refetched
after every dispatch, since a transition changes what comes next.

Two things the officer needs that are not events: **Court Report**, a toolbar download button
hitting `GET /case/{id}/court-report`, and the letter downloads in the timeline. Both go
through `MyApiService.getDownload()`.

There is no Delete control: the API exposes no `DELETE /case` route, and a case with an audit
trail and issued letters is closed, not deleted.

Note that PDF generation and owner emails are fire-and-forget effects on the API side — the
transition succeeds before the PDF exists. The letter download button therefore has to
tolerate a not-yet-rendered PDF (404 → "letter is still generating, try again shortly")
rather than assuming a letter action always has a downloadable file.

Inspection capture is the app's only multipart upload (`photos[]` plus `notes` / `outcome` as
form fields) — see [Cross-cutting work](#cross-cutting-work).

## Phase 4 — fines and clerk payments

**`/fine` (list, `CodeEnforcement.Clerk`)** — `GET /fine?status=&municipalityId=`. Columns:
issued, case (link), property, amount, paid, balance, due (with a past-due treatment), status
chip, `_id` Detail. Default filter `status=open` — "open fines for my town" is the clerk's
actual daily query. No Add button: fines are created by the `issueViolation` transition.

The case number and property address render straight off the fine, which now denormalizes
both at issue time. That was the recommendation in the first draft of this plan and it held
up: the alternative was two extra full-collection fetches on every visit to a clerk's list.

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
following the standard's `_id` Detail column, with counts in the section headings. This is the
mechanism that makes cases get followed up, so it earns the home route.

A user with no officer scope — a clerk, a viewer, or someone not yet assigned to a town —
gets an empty payload from that endpoint rather than an error, so the page falls back to the
role-aware section launcher, and a user with no code enforcement roles at all still gets the
"ask an administrator" alert.

## Phase 6 — reports and audit log

**`/report/monthly` (`CodeEnforcement.Officer`)** — municipality + month pickers, then
`GET /report/monthly` for the six stat tiles and the open-case table, and a Download PDF
toolbar button for `GET /report/monthly/pdf` (the same numbers the nightly job mails to
councils). `municipalityId` is required by the API, so the page selects the user's first town
by default and prompts rather than erroring when none is chosen.

**`/audit-log` (`CodeEnforcement.Admin`)** — the 500 most recent transitions from
`GET /audit-log`: when, actor (resolved to a name), entity, event, from → to. Read-only and
terminal, so no toolbar actions and no `_id` Detail column — case rows link straight to the
case instead. Paging deeper than 500 is listed under [Still open](#still-open).

## The public surface

Two unauthenticated pages under `/public/*`, rendered by their own `public` layout
(`src/layouts/public.vue`): a bare `<v-app>` with no AppBar, no navigation, no sign-in menu
and no data-sync chrome, because a resident arriving from their town's website has no account
and nothing to navigate to. The layout is selected per page with `meta.layout: "public"`, and
`meta.requiresAuth: false` keeps the router guard out of the way.

Both pages are **town-branded**. `GET /public/municipality[/{code}]` was added to the API for
this and returns an allowlist projection — name, mailing address, public phone/email/website,
accent color, and a logo link — keyed by municipality `code`, the same key
`POST /public/tip` takes. A town links to `/public/tip?municipality=OAKLAND` and the shared
`<public-municipality-header>` renders its logo, contact block and accent stripe. The logo
comes through `MyApiService.getObjectUrl(..., false)` rather than a bare `<img src>`, since
the file lives behind the API base URL.

**`/public/tip`** — municipality (locked when named in the URL, otherwise a picker over the
towns accepting tips), property address, description, and optional reporter name/email/phone.
POSTs to `/public/tip` and switches to an acknowledgement card. Because there is no app shell
here, there is no snackbar host: errors render inline as a `v-alert` instead.

**`/public/case`** — lookup by case number or by property address against
`GET /public/case/lookup`, which returns one case for a number and a list for an address. It
renders only what that allowlist projection contains: case number, town, status, dates,
action *types*, and inspection photos. No summary, officer, reporter detail, letter text or
fine amounts — and this page must never start asking for more.

Every call on these pages passes `authentication: false` so the api client neither attaches a
token nor triggers the sign-in flow.

## Cross-cutting work

Resolved while building phases 2–6:

- **File downloads** — `@gcgov/apiservice` already ships `getDownload()`, which blobs the
  response and reads the filename off `Content-Disposition`. Letters, court reports and the
  monthly report PDF all use it; no custom helper was needed. For files that belong *inline*
  rather than in the downloads folder (inspection photos, municipality logos) there is one
  addition, `MyApiService.getObjectUrl()`, and callers revoke the URL on unmount.
- **Multipart uploads** — `MyApiService.postMultipart()` wraps `post()` with a `FormData`
  body. It deliberately does **not** use the library's `postForm()`, which sets
  `Content-Type: multipart/form-data` by hand and so loses the boundary fetch would otherwise
  generate; the API would see an empty `$_FILES`.
- **Municipality context** — `municipality.store.ts` holds the directory plus the selected
  town (persisted via `pick: ['selectedId']`), and exposes `filterQuery` and `nameFor()`. The
  shared `<municipality-filter>` component binds to it, so the choice carries across every
  list screen. It landed as a filter component rather than AppBar chrome — same effect,
  without modifying inherited shell markup.
- **Dates and money** — `formatDate`, `formatDateTime`, `formatCurrency` and `daysOverdue`
  live in `src/constants.ts` alongside `labelFor`, which is where this codebase already keeps
  small shared helpers. Nothing formats inline.

Still to do:

1. **Generated API interfaces.** `src/interfaces/api/*.ts` is hand-written from the PHP
   models. The API generates `app/interfaces/api/IApiInterfaces.ts` from the same models
   (`app\cli\local.bat /cli/typescript`). Once someone can run that against a live install,
   diff it against these files and switch to the generated module as the source of truth —
   the hand-written ones exist so the app compiles before that is possible, and they will
   drift. The four hand-built projections (`IPublicCase`, `IPublicMunicipality`,
   `IMonthlyReport`, `ICaseEvents`) are **not** generated and stay hand-written, because the
   API builds them as allowlists rather than serializing a model.
2. **Server-side paging.** Every list is `?limit=10000` + a client-side `v-data-table`, which
   is what the standard prescribes for reference data. Cases, fines, properties and the audit
   log will outgrow it — the audit log already caps at 500 rows with a banner saying so.
   Switch those to `v-data-table-server` + the `ServerDataTable` model; the API returns
   `X-Total-Count` / `X-Page-Count` on every paged response, which is what
   `MyApiService.getForTable()` reads.
3. **The case-list property join.** `GET /case` returns `propertyId` only, so the case list and
   the dashboard fetch the municipality's properties once and join client side. That is fine
   at current scale but it is a second full-collection fetch; if it becomes a problem, the
   fix is the same denormalization the fine model now does (`propertyAddress` on the case).
4. **Status vocabularies.** `src/constants.ts` mirrors the API's `\app\constants` enums as
   `IChoice[]` with display titles. Keep them in step when the API's enums change — the
   generated interfaces will not carry the enum values.
5. **Offline sync.** `dataSync.store.ts` and Dexie are wired but unused. Field inspection on a
   phone with no signal is the plausible case for it. Recommend leaving it off until an
   officer asks; enabling it means designing conflict handling for workflow transitions,
   which is not a small job.

## Still open

Things that need a decision, or work beyond what has been built.

1. **Officer letter-template editing.** `PUT /municipality/{_id}/letter-template/{type}` lets
   a municipality *officer* edit one template, but the full municipality save is admin-only,
   and the phase-1 page is a single admin-gated record save. If officers should maintain their
   own letter bodies, that wants its own officer-gated screen using the PUT.
2. **`user.municipalityIds` vs `municipality.officerUserIds` / `clerkUserIds`.** Two records
   describe the same relationship and nothing keeps them consistent; only the municipality
   side is authoritative for authorization. Decide whether `municipalityIds` is derived (drop
   it from the user form) or authoritative for something else, and document it. The user form
   currently edits it with a hint pointing at the municipality record as the real grant.
3. **Municipality logo upload.** `POST /municipality/{_id}/logo` exists and the multipart path
   is now in place (`postMultipart`), but the municipality letterhead section still shows
   every branding field except the logo. Wiring it up is small and unblocked — the public
   pages already display whatever logo is on file.
4. **Denormalized fine fields on existing rows.** `fine.caseNumber` and `fine.propertyAddress`
   are populated when the workflow creates a fine. Any fine issued before that change has
   them empty; the list falls back to a generic "Case" link rather than showing a blank. If
   there is data worth keeping, a one-off backfill is a few lines in a CLI job.
5. **Public surface deployment.** The public pages live in this bundle under their own layout,
   which keeps one build and one set of interfaces. The trade-off is that a resident loads the
   whole app bundle to file a tip. If that matters, the split to consider is a separate Vite
   entry point rather than a separate project, so the interfaces and the branding component
   stay shared. CORS is also only half-exercised: same-origin deployment needs none of it, and
   the allowlist in `appDictionary.cors.publicAllowlist` needs real origins before a town can
   embed these pages cross-origin.
6. **Deployment tokens.** `.env.production`, `public/web-prod.config` and `.env` still carry
   `{prod_api_url}`, `{prod_app_url}`, `{prod_app_host_regex}`, `{api_client_id}`,
   `{app_microsoft_client_id}` and `{app_microsoft_tenant_id}`. Dev-critical tokens are
   filled; these need the real deployment values (or a `scripts/setup.ps1` run) before a
   production build.
7. **Nothing here has run against a live API.** Every screen type-checks, lints and builds,
   and every endpoint and payload was read out of the API source rather than guessed — but no
   request has actually been made. The first pass against a running install should expect to
   find response-shape and date-format details that reading could not settle, particularly
   around the base64 file responses and the multipart inspection upload.
