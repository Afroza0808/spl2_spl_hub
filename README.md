# SPL Hub - Phase 1: Project Setup & Architecture

Implements Blueprint section J.2 only: project skeletons, configuration, database foundation, base layout,
UI kit, error handling, `/health`, tests and CI. **No login, registration, dashboards or other Phase 2+ features yet.**

| Layer    | Stack                                                                        |
| -------- | ---------------------------------------------------------------------------- |
| Frontend | React 18, Vite 5, JavaScript, Tailwind CSS 3, React Router 6, TanStack Query |
| Backend  | Node.js, Express 4, zod (validation), pino (logging)                         |
| Database | MySQL 8 via `mysql2` + Knex migrations/seeds                                 |

## Prerequisites (Windows, macOS, Linux)

- Node.js 20 LTS (18.18+ works) - https://nodejs.org
- MySQL 8 running locally (MySQL Installer or XAMPP on Windows) and the root/user password you set
- Git

## 1. Install

```bash
npm run install:all
```

(Installs root, `backend/` and `frontend/` dependencies.)

## 2. Configure environment

Windows (Command Prompt):

```bat
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

PowerShell: `Copy-Item backend\.env.example backend\.env` and `Copy-Item frontend\.env.example frontend\.env`.
macOS/Linux: `cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env`.

Edit `backend/.env` and set `DB_USER` / `DB_PASSWORD` for your MySQL server.

## 3. Create, migrate and seed the database

```bash
npm run db:setup
```

This creates the `spl_hub` database (utf8mb4), runs the Knex migrations (Phase 1: `users`, `roles`, `permissions`,
`role_permissions`; Phase 2: `batches`, profiles, `user_roles`, `sessions`, `password_reset_tokens`, `audit_logs`)
and seeds 6 roles, 20 permissions and their mapping, plus three development batches (16, 17, 18; skipped in
production). Every step is repeatable.

Other commands: `npm run db:migrate`, `npm run db:seed`, `npm run db:reset` (rollback all, migrate, seed),
and in `backend/`: `npm run db:rollback`.

## 4. Run both applications

```bash
npm run dev
```

- API: http://localhost:5000 (health: http://localhost:5000/health)
- Web: http://localhost:5173 (sign in, register, admin approval; Phase 2 details in [docs/PHASE2.md](docs/PHASE2.md))

Or run separately: `npm run dev:api` and `npm run dev:web`.

The Vite dev server proxies `/api` and `/health` to the backend, so no CORS setup is needed locally.

## 5. Test, lint, build

```bash
npm test               # backend (Jest + Supertest) and frontend (Vitest + Testing Library)
npm run lint
npm run format:check   # npm run format to fix
npm run build          # production build of the frontend (frontend/dist)
```

Database integration tests (migrations, seeds, constraints) are skipped unless you opt in:

- Command Prompt: `cd backend && set RUN_DB_TESTS=true && npm test`
- PowerShell: `cd backend; $env:RUN_DB_TESTS="true"; npm test`
- macOS/Linux: `cd backend && RUN_DB_TESTS=true npm test`

## Project structure

```
spl-hub/
  package.json            root scripts (dev, test, lint, db:*)
  render.yaml             Render blueprint for the API (MySQL host is external, see OD-27)
  .run/                   IntelliJ IDEA run configurations (npm scripts)
  .github/workflows/ci.yml  lint + format + tests (+ MySQL migrations) + build
  backend/
    knexfile.js           Knex CLI + runtime config (utf8mb4, UTC)
    .env.example
    migrations/           20260101000100_create_users_table.js, ..._create_roles_and_permissions_tables.js
    seeds/                001_roles_and_permissions.js (idempotent)
    scripts/createDatabase.js
    src/
      app.js server.js routes.js
      config/             env.js (zod-validated), db.js, logger.js
      middleware/         validate.js, errorHandler.js, authenticate.js*, requirePermission.js*
      shared/             errors.js, response.js, asyncHandler.js, pagination.js
      db/                 timestamps.js, catalog/rolesPermissions.js
      modules/
        health/           GET /health
        system/           GET /api/v1/system/status
    tests/                health, catalog, db.integration
  frontend/
    vite.config.js tailwind.config.js (Blueprint G tokens) vercel.json .env.example
    src/
      main.jsx index.css
      app/                App.jsx (routes), AppProviders.jsx, layouts/AppShell.jsx
      components/layout/  TopBar.jsx, Sidebar.jsx
      components/ui/      Button, FormField/Input, StatusBadge, DataTable, Card, EmptyState, Spinner, Toast
      config/navigation.js
      api/                http.js (ApiError), system.js
      pages/              SystemStatusPage.jsx, NotFoundPage.jsx, UiKitPage.jsx (dev only: /dev/ui-kit)
```

\* Placeholders that return 501 until Phase 2; not wired to any route.

## API conventions (Blueprint I.3)

- Base path `/api/v1`; success `{ "data": ..., "meta"?: ... }`.
- Errors always `{ "error": { "code", "message", "details"?, "requestId" } }` (400 validation, 404 `ROUTE_NOT_FOUND`, 500 `INTERNAL_ERROR`).
- Add routes in `backend/src/modules/<feature>/`, mount them in `backend/src/routes.js`, validate with `validate({ body, query, params })`.

## Compatibility notes for later phases

- Phase 2 (authentication) is documented in [docs/PHASE2.md](docs/PHASE2.md): create the first Admin with `npm run admin:create` before using the approval screens.
- Migrations are additive from here on; never edit an applied migration.
- Roles `BOARD_MEMBER` and `IDEA_MANAGER` are provisional (OD-08, OD-09).

## Troubleshooting

- `Access denied for user` - fix `DB_USER` / `DB_PASSWORD` in `backend/.env`.
- `ECONNREFUSED 3306` - MySQL is not running or `DB_HOST` / `DB_PORT` is wrong.
- Cannot sign in as the first Admin - run `npm run admin:create` (see docs/PHASE2.md).
- `429 Too Many Requests` while testing - the auth rate limiter is in memory; restart the API to reset it.
- System Status page says "Cannot reach the server" - start the API (`npm run dev:api`) and check port 5000.
- "Database foundation: run npm run db:setup" - migrations have not been applied.
- Port in use - change `PORT` in `backend/.env` and `VITE_PROXY_TARGET` in `frontend/.env`.

## Opening and running in IntelliJ IDEA

Requires **IntelliJ IDEA Ultimate** (bundled JavaScript/Node.js support) for the one-click run configurations.
IntelliJ IDEA Community works too: use the **Terminal** tool window (Alt+F12) for every command below.

1. **File > Open**, select the `spl-hub` folder (the one containing the root `package.json`), choose **Trust Project**.
2. **Settings > Plugins**: make sure **Node.js** (Ultimate) is enabled. Optional: Tailwind CSS, Prettier, ESLint.
3. **Settings > Languages & Frameworks > Node.js**: set **Node interpreter** to Node 20 (installed from nodejs.org) and tick **Coding assistance for Node.js**.
4. Open the **Terminal** tool window and run `npm run install:all`.
5. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` (right-click > Copy, Paste, rename). Edit `DB_USER` and `DB_PASSWORD` in `backend/.env`.
6. In the run-configuration drop-down (top right) pick **1 DB setup** and press Run (green arrow). Expect `Database "spl_hub" is ready.`
7. Run **2 API dev**, then **3 Web dev** (each opens its own Run tool window). Open http://localhost:5173.
8. Phase 2: edit the three `BOOTSTRAP_ADMIN_*` values in **7 Create admin** (Run > Edit Configurations) and run it once to create the first Admin. **8 Backend DB tests** runs the authentication integration tests against MySQL.
9. To test: run **4 Backend tests**, **5 Frontend tests**, **6 Frontend build**.

Optional: **Settings > Languages & Frameworks > JavaScript > Prettier** > tick **Run on save**; **Settings > Languages & Frameworks > JavaScript > Code Quality Tools > ESLint** > **Automatic ESLint configuration**.

## Expected output

`npm run db:setup`:

```
Database "spl_hub" is ready.
Batch 1 run: 2 migrations
Ran 1 seed files
```

`npm run dev:api`: `SPL Hub API listening on http://localhost:5000 (development)`

`http://localhost:5000/health`:

```json
{
  "status": "ok",
  "service": "spl-hub-backend",
  "version": "0.1.0",
  "environment": "development",
  "uptimeSeconds": 12,
  "timestamp": "...",
  "checks": { "database": "up" }
}
```

`http://localhost:5000/api/v1/system/status`: `{"data":{"name":"SPL Hub",...,"database":{"connected":true,...},"foundation":{"migrated":true,"roles":6,"permissions":20}}}`

`npm run dev:web`: `Local: http://localhost:5173/`. The page shows **System Status** with API, MySQL and Database
foundation each marked **Connected** ("6 roles, 20 permissions").

`npm test`: backend `Tests: 11 passed, 3 skipped` (14 passed with `RUN_DB_TESTS=true`); frontend `Tests 7 passed (7)`.
