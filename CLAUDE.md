# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

FTZ-ERP — a multi-tenant ERP/CDE platform for construction and industrial-zone management (targeted at Vietnamese users; some scripts and UI copy are in Vietnamese). Turborepo + pnpm monorepo, Node 22+, pnpm 10+.

## Commands

```bash
pnpm setup            # one-time dev setup: .env, install, docker services, migrate, seed
pnpm dev              # start all dev servers (web on http://localhost:3000)
pnpm build            # build all packages (turbo)
pnpm typecheck        # tsc --noEmit across workspaces
pnpm lint             # biome check .
pnpm lint:fix         # biome check --write .

# Database (run from repo root, filtered to @ftz-erp/db)
pnpm db:generate      # prisma generate
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # seed demo tenant + roles + admin user

# From packages/db directly:
pnpm --filter @ftz-erp/db db:studio    # Prisma Studio
pnpm --filter @ftz-erp/db db:push     # push schema without a migration
pnpm --filter @ftz-erp/db db:reset    # drop + re-migrate + reseed
```

There is no test framework configured yet (turbo defines a `test` task but no workspace implements it).

Linting/formatting is **Biome**, not ESLint/Prettier: double quotes, semicolons, trailing commas, 2-space indent, 100-char lines. Run `pnpm lint:fix` before committing.

## Infrastructure

Two docker-compose files with different purposes:

- `infra/docker/docker-compose.yml` — full dev stack for local development: TimescaleDB/Postgres 16 (port 5432), Redis, MinIO (9000/9001), Meilisearch (7700), Temporal (7233, UI 8080), Mailhog (8025). `infra/docker/init-db.sql` installs Postgres extensions (ltree, pg_trgm, timescaledb, …) and the `current_tenant_id()`/`current_user_id()` RLS helper functions.
- `docker-compose.yml` (root) — simplified one-command demo (postgres + redis + app container). `CHAY-APP.sh`/`CHAY-APP.bat` are non-technical launchers for it; `docker-entrypoint.sh` does `prisma db push` + conditional seed on container start.

Default seed login: `admin@ftz-erp.com` (password verification is not implemented yet — any password works; see TODO in `apps/web/src/lib/auth.ts`).

## Architecture

### Workspace layout

- `apps/web` (`@ftz-erp/web`) — Next.js 15 App Router, React 19, Tailwind CSS v4, Radix UI primitives, recharts, react-hook-form + zod.
- `packages/db` (`@ftz-erp/db`) — Prisma 6 client + schema. Exports: `.` (singleton client + all Prisma types), `./client`, `./rls`.
- `packages/auth` (`@ftz-erp/auth`) — framework-agnostic RBAC helpers (zod only). Exports `./permissions` and `./rbac`.
- `packages/config` (`@ftz-erp/config`) — shared tsconfigs (`tsconfig/base.json`, `node.json`, `nextjs.json`).
- `services/*` is declared in `pnpm-workspace.yaml` but empty so far.

Workspace packages are consumed as TypeScript source (exports point at `src/*.ts`) — there is no build step for `packages/*`; the Next.js app compiles them.

### Multi-tenancy (load-bearing convention)

Every domain model carries a `tenantId` column and `@@map`s to a snake_case table name. Data isolation happens two ways:

1. **Application-level**: server components/queries must filter by `tenantId` from the session (see `apps/web/src/app/(platform)/dashboard/page.tsx` for the pattern).
2. **Postgres RLS**: `packages/db/src/rls.ts` provides `withRls(prisma, {tenantId, userId})`, which sets `app.tenant_id`/`app.user_id` session config inside a transaction; RLS policies read them via the SQL helper functions from `init-db.sql`.

When adding models or queries, always include `tenantId` (with an index) and scope queries by it.

### Prisma multi-file schema

The schema lives in `packages/db/prisma/schema/` split by domain: `foundation.prisma` (tenants, CDE containers, documents), `auth.prisma`, `projects.prisma`, `work.prisma`, `hrm.prisma`, `finance.prisma`, `assets.prisma`, `business.prisma`. All prisma CLI commands need `--schema prisma/schema` (already baked into the package scripts). IDs are Postgres-generated UUIDs (`dbgenerated("gen_random_uuid()")`).

### Auth & RBAC

- NextAuth v5 (beta) with a Credentials provider and JWT sessions — config in `apps/web/src/lib/auth.ts`. The JWT/session carry `userId`, `tenantId`, and a flattened `permissions` string array collected from the user's roles at login.
- Route protection: `apps/web/src/middleware.ts` redirects unauthenticated requests to `/login`; the `(platform)` layout also checks the session server-side.
- Permissions are strings of the form `"resource:action"` (e.g. `projects:read`) with wildcard `"resource:*"` support. Valid resources/actions are the const arrays in `packages/auth/src/permissions.ts`; check/assert with `checkPermission`/`assertPermission` from `packages/auth/src/rbac.ts`. Roles are per-tenant DB rows storing a permissions array (seeded in `packages/db/prisma/seed/index.ts`).

### Web app conventions

- Route groups: `(auth)` for login, `(platform)` for the authenticated shell (Sidebar + Topbar). Module pages live at `(platform)/<module>/page.tsx` (dashboard, projects, work/tasks, hrm/employees, finance, assets, documents, admin/users).
- Pages are React Server Components querying Prisma directly via `prisma` from `@ftz-erp/db`; there is no API layer in use yet. tRPC and React Query are in `package.json` but not wired up.
- `@/*` path alias maps to `apps/web/src/*`. Shared UI utilities in `apps/web/src/lib/utils.ts` (`cn`, `formatCurrency`, …).

### Document/CDE domain

Documents follow the ISO 19650 CDE model: a container hierarchy (`CdeContainer`, ltree paths), ISO 19650-2 naming fields on `Document`, a lifecycle state machine `WIP → SHARED → PUBLISHED → ARCHIVED`, immutable `DocumentRevision`s (MinIO storage keys, SHA-256 checksums), and multi-step `DocumentApproval` rows. Preserve the lifecycle ordering when touching document status logic.
