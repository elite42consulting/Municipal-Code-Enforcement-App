# Municipal Code Enforcement — app

The Vue 3 + **Vuetify 4** + Vite front end for the
[municipal code enforcement API](https://github.com/elite42consulting/municipal-code-enforcement-api).
Created from [`gcgov/framework-frontend-template`](https://github.com/gcgov/framework-frontend-template).

A shared code enforcement officer works across several municipalities: complaints come in,
become property-keyed cases, move through a workflow (inspection → notice → warning →
violation → closed) that generates branded letters, and produce fines that town clerks
collect. This app is the officer's and clerk's interface to that.

## Documentation

- [`docs/ui-implementation-plan.md`](docs/ui-implementation-plan.md) — **what is built and what
  comes next**, phase by phase, with the open questions and API gaps.
- [`CLAUDE.md`](CLAUDE.md) — architecture, tech stack, and conventions.
- [`docs/ui-patterns-crud.md`](docs/ui-patterns-crud.md) — the binding standard for CRUD
  (list/view/edit/delete) entity screens.
- [`docs/ui-standards.md`](docs/ui-standards.md) — broader UI conventions: shell, forms,
  tables, icons, typography, notifications, and access control.
- [`docs/vuetify-4-upgrade.md`](docs/vuetify-4-upgrade.md) — Vuetify 3 → 4 notes and dependency
  versions.

## Install and run

```bash
yarn install     # yarn is the canonical package manager
yarn dev         # dev server on https://localhost:8080 (generates dev certs if missing)
yarn build       # type-check (vue-tsc) + production build
yarn typecheck   # vue-tsc --noEmit
yarn lint        # eslint
yarn format      # prettier --write src/
```

`yarn dev` proxies nothing — it calls the API directly at
`VUE_APP_CODE_ENFORCEMENT_API_URL` (see `.env`), so a local API install needs to be running
and CORS-reachable.

## Configuration

`.env` (dev) and `.env.production` carry the app's settings. The template tokens that matter
for local development are already substituted; these deployment-specific ones are **not** and
must be filled before a production build:

| Token | Where | What it is |
|---|---|---|
| `{api_client_id}` / `{prod_api_client_id}` | `.env`, `.env.production` | the API's OAuth client id (app guid for a `gcgov\framework` API) |
| `{prod_api_url}` | `.env.production` | production API base URL |
| `{prod_app_url}` | `.env.production`, `public/web-prod.config` | production app URL |
| `{prod_app_host_regex}` | `public/web-prod.config` | production host, escaped for the IIS rewrite rule |
| `{app_microsoft_client_id}` / `{app_microsoft_tenant_id}` | `.env`, `.env.production` | Azure app registration for Microsoft sign-in |

`scripts/setup.ps1` (inherited from the template) can substitute them interactively; pressing
enter at a prompt skips that value, so it is safe to re-run for only the tokens above.

## Roles

Route access and control gating key off these role strings (`src/constants.ts`, mirroring
`\app\constants` in the API):

| Role | Grants |
|---|---|
| `CodeEnforcement.Admin` | everything, including municipality configuration; bypasses per-town scoping |
| `CodeEnforcement.Officer` | case work in the towns the user is listed on as an officer |
| `CodeEnforcement.Clerk` | read those towns' cases and fines; record fine payments |
| `CodeEnforcement.Viewer` | authenticated read-only, no town scope |
| `User.Read` / `User.Write` | the framework user-crud screens |

Officer and clerk authority is additionally scoped per municipality on the server
(`municipality.officerUserIds` / `clerkUserIds`), so holding the role is necessary but not
sufficient — the API can still refuse an action for a town the user is not assigned to.
