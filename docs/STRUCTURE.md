# Project structure / โครงสร้างโปรเจกต์

A map of where things live, so you know where to look and where new code goes.
แผนที่ของโค้ด: อะไรอยู่ตรงไหน และโค้ดใหม่ควรวางไว้ที่ไหน

```
morning/
├── src/
│   ├── app/                 Pages and API routes (Next.js App Router)
│   │   ├── (app)/           Signed-in app: dashboard, tasks, projects, ceo, crm, …
│   │   ├── api/             Route handlers: auth, webhooks, cron, uploads, …
│   │   ├── login/ onboarding/ rules/   Pages outside the signed-in layout
│   │   ├── share/ crm/doc/  Public share links (token in the URL)
│   │   └── layout.tsx, page.tsx, error.tsx, not-found.tsx, globals.css
│   ├── components/          React components, one folder per feature
│   ├── lib/                 Server logic, helpers, database clients
│   └── proxy.ts             Default-deny gate in front of every request
├── prisma/
│   ├── schema.prisma        Main database (users, tasks, goals, CRM, …)
│   ├── intern-schema.prisma Internship database (second Postgres DB)
│   ├── migrations/          Migrations for the main database
│   └── demo-seed.mjs        Made-up demo data (only runs on a DB named *demo*)
├── docker/postgres-init/    Creates the second database on first start
├── docs/                    INSTALL, STRUCTURE, crontab example, feature notes
├── public/                  Logo, icons, PWA manifest
├── Dockerfile               Production image (build + prune + run)
├── docker-compose.yml       Full stack: app + Postgres + Redis
└── docker-compose.dev.yml   Postgres + Redis only, for `pnpm dev`
```

## `src/app` — pages and routes

| Folder | What it is |
|---|---|
| `(app)/dashboard` | Home: today's focus, calendar, goals, briefing |
| `(app)/checkin` | Daily check-in / check-out with office geofence |
| `(app)/tasks`, `(app)/projects` | Tasks, project boards, meetings, deploy checklists, vault |
| `(app)/calendar`, `(app)/inbox` | Team calendar, notifications inbox |
| `(app)/leave`, `(app)/me`, `(app)/history` | Leave / overtime, own profile, own history |
| `(app)/ceo`, `(app)/admin`, `(app)/team` | Dashboards, people and team admin, approvals |
| `(app)/company`, `(app)/handbook`, `(app)/guide` | Company goals, handbook pages, user guide |
| `(app)/crm`, `(app)/recruit`, `(app)/content` | CRM, recruiting, content calendar / Facebook |
| `(app)/internship`, `(app)/mentor` | Internship module (uses the intern database) |
| `api/cron/*` | Scheduled jobs, called by an outside scheduler with `CRON_SECRET` |
| `api/webhooks/line` | LINE Messaging API webhook |
| `api/auth/*` | NextAuth (Google) and LINE LIFF sign-in |

## `src/components` — UI by feature

Every component sits in a folder named after the feature that owns it. Nothing lives loose in the root.
คอมโพเนนต์ทุกตัวอยู่ในโฟลเดอร์ตามฟีเจอร์ ไม่มีไฟล์ลอยที่ราก

| Folder | Contents |
|---|---|
| `ui/` | shadcn/Radix building blocks (button, dialog, …). Don't put feature logic here. |
| `common/` | Shared widgets used by many features: rich editor, date pickers, checklist, lightbox, emoji |
| `layout/` | App shell: sidebar, top bar, mobile nav, page header, theme, banners, welcome tour |
| `dashboard/` | Home page cards: smart focus, today calendar, briefing, weekly goals |
| `tasks/` | Task list / kanban / detail view, comments, attachments, editors |
| `projects/` | Project pages: boards, stages, timeline, meetings, deploys, vault, team |
| `share/` | Public share pages for boards, tasks, meeting notes |
| `calendar/`, `checkin/`, `inbox/`, `leave/`, `kudos/`, `people/` | One feature each |
| `ceo/`, `admin/`, `company/`, `settings/` | Management screens |
| `crm/`, `recruit/`, `content/`, `handbook/`, `weekly-report/` | Business modules |
| `internship/`, `internship-admin/`, `mentor/`, `onboarding/`, `auth/` | Intern, onboarding and sign-in flows |

## `src/lib` — logic and helpers

| Path | Contents |
|---|---|
| `actions/` | **Server Actions** (`"use server"`): every write goes through here. Each one checks the session itself. |
| `prisma.ts`, `intern-prisma.ts`, `redis.ts` | Database / Redis clients (one shared instance each) |
| `auth.ts`, `auth-guard.ts`, `auth-handlers.ts` | NextAuth setup and the `requireActiveUser()` page guard |
| `site-config.ts` | Company-specific values read from env (domain, HR e-mails, LINE OA) |
| `utils.ts`, `crypto.ts`, `safe-markdown.ts`, `serve-upload.ts` | Small shared helpers |
| `vault.ts`, `vault-crypto.ts`, `kpi.ts`, `sidebar-badges.ts` | Project vault encryption, KPI maths, sidebar counters |
| `checkin/` | Geofence, office network check, workday boundaries, check-in moods |
| `tasks/` | Task queries, task links, task e-mails, description-to-text |
| `projects/` | Project access and capabilities, boards, phases, go-live, team roles |
| `content/` | Content calendar access, metadata, Facebook publishing |
| `crm/` | CRM access, money / Thai baht text, SLA, reports, seller details (`company.ts`) |
| `recruit/` | Recruiting labels |
| `internship/` | Intern insights, moods, evaluation categories, mentor helpers, user-id resolver |
| `notifications/` | Who may be notified today (`should-notify.ts`), notification links and styles |
| `integrations/` | Outside services: LINE, Google Calendar / Gmail / Directory, Facebook, Lark, SMTP, Anthropic |

## Where new code goes

- **New page** → `src/app/(app)/<feature>/page.tsx`. Call `requireActiveUser()` before loading data.
- **New write (create / update / delete)** → a Server Action in `src/lib/actions/<feature>.ts`. Start with `await actionSession()`, check the input with zod, then `revalidatePath`.
- **New component** → `src/components/<feature>/`. Only truly shared pieces go in `common/`.
- **New helper** → `src/lib/<feature>/` if it belongs to one feature, otherwise `src/lib/`.
- **New outside service** → `src/lib/integrations/`, with its keys in `.env.example`.
- **New scheduled job** → `src/app/api/cron/<name>/route.ts`, **plus** a line in your scheduler (see `docs/crontab.example`). The route alone never runs.
- **Database change** → edit `prisma/schema.prisma`, run `pnpm db:migrate:dev`, commit the new migration folder.
