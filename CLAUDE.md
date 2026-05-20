# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Important: Next.js version warning

This project uses Next.js 16, which has breaking changes from prior versions. APIs, conventions, and file structure may differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any Next.js-specific code.

## Commands

```bash
pnpm install                  # Install dependencies (runs prisma generate as postinstall)
pnpm dev                      # Start dev server
pnpm build                    # Production build
pnpm start                    # Start production server
pnpm lint                     # ESLint
node --test                   # Run all tests (Node.js native test runner)
node --test test/<file>.mjs   # Run a single test file
pnpm db:generate              # Regenerate Prisma client
pnpm db:migrate --name <name> # Create and apply a migration
pnpm db:seed                  # Seed the database
pnpm backup                   # Backup database
```

## Architecture

**Stack:** Next.js 16 App Router + Prisma + SQLite + Ant Design + Tailwind CSS 4

**Directory layout:**
- `src/app/` — Next.js App Router pages and API routes
  - `(auth)/login/` — Login page (unauthenticated)
  - `(dashboard)/` — Authenticated pages: tree, members, relations, materials, logs
  - `api/` — REST API routes under `/api/members`, `/api/relations`, `/api/materials`, `/api/tree`, `/api/auth`, `/api/logs`
- `src/lib/` — Shared libraries: auth, prisma client, relations validation, tree building, logger, storage
- `src/components/` — React components organized by domain (members, tree, materials, relations, auth, logs)
- `src/hooks/` — Custom hooks for member CRUD and relation actions
- `prisma/` — Schema, migrations, and seed script
- `test/` — Tests using Node.js native test runner (`.mjs` files)
- `data/` — Runtime data directory (SQLite DB, uploads)
- `scripts/` — Backup and Docker image export/import scripts

**Auth flow:** JWT-based sessions via `jose`. `src/lib/auth.ts` handles token creation/verification, cookie management, and session retrieval. `src/proxy.ts` (Next.js middleware) redirects unauthenticated requests to `/login`. All API routes call `getSessionFromRequest(request)` to authorize. Pages in `(dashboard)` call `requireAdminSession()` at the layout level.

**Data model (Prisma/SQLite):**
- `FamilyMember` — Core entity with name, gender, dates, generation, alive status
- `MemberRelation` — Directed relations: `FATHER_OF`, `MOTHER_OF`, `SPOUSE_OF` (self-referential on FamilyMember with `RelationFrom`/`RelationTo`)
- `MaterialAsset` — Uploaded files (images, PDFs, docs) with `MaterialBinding` to link to members
- `AdminUser` — Single admin role; password hashed with bcryptjs
- `OperationLog` — Audit trail for all CREATE/UPDATE/DELETE/LOGIN actions

**Tree visualization:** `src/lib/tree.ts` — `findTreeRoot()` identifies the root member (member without a father, with most descendants), `buildPaternalSubtree(rootId, maxDepth)` builds the tree including spouse nodes and edges. The tree API is at `/api/tree/root` and `/api/tree/subtree/[memberId]`. The frontend uses `react-d3-tree` (`src/components/tree/genealogy-tree.tsx`).

**Validation:** All inputs validated with `zod`. Schemas in `src/lib/validators/`. Relation creation validates gender constraints, duplicate parents, and ancestry cycle detection (BFS in `wouldCreateAncestryCycle`).

**API pattern:** Each route file exports `dynamic = "force-dynamic"`. Handlers parse input, validate with zod, perform the operation via Prisma, log the action via `logAdminAction()`, and return JSON.

**Styling:** Tailwind CSS 4 with custom CSS variables (defined in `src/app/globals.css`). Ant Design for complex UI components (tables, modals, forms).

**Docker:** Multi-stage Dockerfile. Entrypoint script auto-runs migrations (`prisma migrate deploy`) and optionally seeds on first run (`RUN_DB_SEED=true`). Data persisted via volume mount at `/app/data`.
