# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

> **This is NOT the Next.js you know.** Pinned to **Next.js 16.5 / React 19**. APIs, conventions, and file structure differ from older Next. When unsure about a Next API, read the relevant guide in `node_modules/next/dist/docs/` before writing code. Heed deprecation notices.

## What this is

**Morning** — an internal HR / work-OS for a small company. Employees check in, manage tasks/goals/leave, read the handbook; managers/CEO get dashboards and leaderboards; a separate **Internship** module mirrors a second database. UI copy is **Thai**. Auth is Google Workspace–only, restricted to one domain (`NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`). Company-specific values (domain, HR/CRM e-mails, LINE OA, office location) live in env and are read through `src/lib/site-config.ts`; seller details for CRM documents are in `src/lib/crm/company.ts`.

## Commands

Package manager is **pnpm** (`pnpm@10.33.0`). There is **no test suite**.

```bash
pnpm dev                 # local dev server (next dev) on :3000
pnpm build               # production build
pnpm check               # typecheck + lint (eslint: next core-web-vitals + typescript configs)

# Prisma — TWO schemas, regenerate after editing either:
pnpm db:generate         # both clients: "@prisma/client" and ".prisma/intern-client"
pnpm db:migrate:dev      # new migration (main DB)
pnpm db:migrate          # apply (runs automatically on container start)
pnpm db:push:intern      # create/update intern tables (intern schema has no migrations)
pnpm db:setup            # generate + migrate + push:intern, for a fresh install
```

Local Postgres + Redis: `docker compose -f docker-compose.dev.yml up -d`. Full install guide: `docs/INSTALL.md` / `docs/INSTALL.th.md`. Folder map: `docs/STRUCTURE.md`.

### Deploy (Docker)

```bash
docker compose up -d --build      # rebuild + restart the `app` service
docker compose logs -f app
```

The container's `CMD` runs `prisma migrate deploy` (main schema) then `next start`. The container is **hardened**: `read_only: true` rootfs, only `/tmp` and `/app/.next/cache` are writable tmpfs, `cap_drop: ALL`, `no-new-privileges`. Anything that writes to disk at runtime must go to `./uploads` (bind-mounted) — not the rootfs.

## Architecture

### Two databases / two Prisma clients
This is the single most important thing to understand. There are **two separate Postgres databases**, each with its own generated client:

- **Main DB** — `DATABASE_URL`, schema `prisma/schema.prisma`, imported as `import { prisma } from "@/lib/prisma"` (`@prisma/client`). Owns Users, Tasks, Goals, CheckIns, Leave, Teams, Notifications, handbook (`KnowledgePage`), KPIs, Kudos, weekly reports, etc.
- **Intern DB** — `INTERN_DATABASE_URL`, schema `prisma/intern-schema.prisma`, imported as `import { internPrisma } from "@/lib/intern-prisma"` (`.prisma/intern-client`). A **read-mostly mirror** of the separate intern-app, powering the `/internship` and `/mentor` sections.

The two databases have **independent user-id spaces**. A Morning `session.user.id` is NOT a valid FK in the intern DB. When writing intern-DB records on behalf of the logged-in user, resolve the id first via `resolveInternUserId()` in `src/lib/internship/user-resolver.ts` (matches by `lineUserId` then email, auto-provisioning a mirror user). Never pass a Morning user id directly into an `internPrisma` write.

### Auth & access control
- NextAuth v5 (beta) in `src/lib/auth.ts`, **database session strategy**, Google provider only. `signIn` callback hard-rejects any e-mail outside `ALLOWED_EMAIL_DOMAIN` (and requires the Google `hd` claim to match).
- New users are created `EMPLOYEE` / `PENDING` / `active: false` and must be admin-approved.
- The session is augmented (see the `declare module "next-auth"` block) with `role`, `status`, `teamId`, `active`, `lineLinked`, `jiraLinked` (`jiraLinked` is legacy: the Jira integration was removed, the DB columns remain for old attachments).
- Roles: `EMPLOYEE | MANAGER | CEO | ADMIN` (intern schema adds `INTERN | MENTOR | UNIVERSITY_ADVISOR`).
- Route gating: `src/proxy.ts` is default-deny — every non-public path needs a valid database session (pages redirect to `/login`, APIs get 401), PENDING users go to `/onboarding`, disabled users are signed out. Pages that load data must also call `requireActiveUser(roles?)` from `src/lib/auth-guard.ts`, because Next renders layouts and pages in parallel (a layout redirect alone does not stop page data). Per-section layouts (`ceo/`, `internship/`, `mentor/`, `admin/`) gate by role.
- **Server Actions re-check auth themselves** — actions in `src/lib/actions/*` call `await actionSession()` (APPROVED + active only) and throw on missing session / insufficient role. Server Actions can be called directly by ID, so never rely on page gating for a mutation or a read.

### Code layout
- `src/app/(app)/*` — authenticated app pages (route group, shares the gated layout). `src/app/login`, `/onboarding`, `/rules` sit outside it.
- `src/app/api/*` — route handlers: `auth/[...nextauth]`, `webhooks/line`, `cron/*` (see below), `auth/line` (LIFF login), avatars, attachments.
- `src/lib/actions/*` — **Server Actions** (`"use server"`), the primary mutation path. Validate input with **zod**, then `prisma`/`internPrisma`, then `revalidatePath`. This is where business logic lives; prefer adding an action over an API route.
- `src/lib/integrations/*` — external services: `line` (Messaging API push/flex + signature verify), `line-link` (account linking), `ai`/`ai-briefing` (Anthropic SDK — task prioritization & daily briefing), `gcal`/`gmail`/`google-directory` (Google Workspace), `facebook` (Page auto-post), `lark`, `mail` (nodemailer/SMTP).
- `src/lib/<feature>/*` — per-feature helpers: `checkin/` (geofence, office network, workday, moods), `tasks/`, `projects/` (access/caps, boards, phase, go-live, team), `content/`, `crm/`, `recruit/`, `internship/`, `notifications/`. Shared singletons and helpers (`prisma`, `intern-prisma`, `redis`, `auth*`, `utils`, `site-config`, `crypto`, `vault*`) stay at the `src/lib` root.
- `src/lib/notifications/should-notify.ts` — gatekeeper used by every notification cron: `isWorkingDay()` (skips weekends + `CompanyHoliday`), `usersOnLeave()`, `filterNotifiableUsers()` (active + has `lineUserId` + not on leave). **Use these before sending any LINE notification** rather than re-implementing the checks.
- `src/components/ui/*` — shadcn/Radix primitives (`components.json`). Every other component lives in a feature folder (`tasks/`, `projects/`, `layout/`, `dashboard/`, `common/` for shared widgets, …); don't add loose files at the `src/components` root.
- Import alias: `@/*` → `src/*`.

### Notifications / cron
LINE is the main notification channel (`linePush`/`lineFlex` in `src/lib/integrations/line.ts`). Crons are **GET route handlers under `src/app/api/cron/*`**, each guarded by `Authorization: Bearer ${CRON_SECRET ?? AUTH_SECRET}`. They are NOT triggered by the app — an external scheduler (e.g. host crontab with `curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/<name>`) calls them, e.g. `morning-digest` 08:00, `evening-summary`, check-in reminders M–F, goal/report reminders, `publish-facebook` every 10 min. `docs/crontab.example` + `scripts/cron-call.sh` is the reference schedule. When you add a cron route, you must also add a line there — the route alone does nothing.

ioredis (`src/lib/redis.ts`, `REDIS_URL`) backs the content / Facebook features (short-lived Facebook connect state). There is no job queue; scheduled work goes through the cron routes.

### Conventions
- Lint: the React Compiler rules (`set-state-in-effect`, `purity`, `refs`, `immutability`) are warnings on purpose (the compiler is not enabled); fix them when you touch the code. `_`-prefixed vars/args are allowed as intentionally unused.
- All Prisma/Redis clients use the **global-singleton pattern** (guard against dev hot-reload duplicate connections) — follow it for any new long-lived client.
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` is pinned in env so Server Action IDs stay stable across deploys (prevents "Failed to find Server Action" after users refresh). Don't drop it.
- `output: "standalone"` is intentionally **disabled** in `next.config.ts` (Turbopack + pnpm hash mismatch); the Docker runtime ships the full builder tree and `pnpm prune --prod`.
- UI is Thai; dates/times via `date-fns` + helpers in `src/lib/utils.ts` (`formatThaiDate`, `formatTime`). Timezone is `APP_TIMEZONE` (Asia/Bangkok); cron times in the host crontab are written in UTC.
