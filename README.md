<p align="center">
  <img src="public/codelabs-mark.png" alt="Codelabs" width="96" />
</p>

<h1 align="center">Morning — Work OS</h1>

<p align="center">
  ระบบ HR และงานประจำวันของทีมเล็ก: เช็กอิน งาน เป้าหมาย ลางาน คู่มือบริษัท และโมดูลฝึกงาน<br/>
  An open-source HR / work OS for small teams. UI is in Thai.<br/>
  Built by <b>Codelabs</b> · MIT License
</p>

---

## Features

- **Check-in** with office geofence and optional office-IP badge
- **Tasks, weekly goals, KPIs, kudos** and weekly reports
- **Leave and overtime** requests with manager / HR approval
- **Handbook** (company knowledge pages, optional Notion sync)
- **CEO / manager dashboards** and leaderboards
- **Projects** with files and an encrypted credentials vault (PIN-protected)
- **Content calendar** with optional Facebook Page auto-post
- **CRM** (customers, deals, documents, support) and **recruiting**
- **Internship module** (interns, mentors, logbook) on a second database
- **Integrations** (all optional): LINE Messaging/LIFF, Google Calendar/Gmail, Jira, Notion, Lark, SMTP, Anthropic (AI coach)

## Requirements

- Node.js 22, pnpm 10 (`corepack enable`)
- PostgreSQL 16 (two databases: main + intern)
- Redis 7
- A Google Cloud OAuth client; sign-in is limited to one Google Workspace domain

## Quick start (local)

```bash
cp .env.example .env.local          # fill in at least the "Required" block
pnpm install
pnpm prisma generate --schema=./prisma/schema.prisma
pnpm prisma generate --schema=./prisma/intern-schema.prisma
pnpm prisma migrate deploy --schema=./prisma/schema.prisma
pnpm prisma db push --schema=./prisma/intern-schema.prisma   # only if you don't already have an intern DB
pnpm dev                             # http://localhost:3000
```

The first person to sign in is created as `PENDING`. Promote the first admin directly in the database:

```sql
UPDATE "User" SET role = 'ADMIN', status = 'APPROVED', active = true WHERE email = 'you@your-domain.example';
```

After that, admins approve new people from **Admin → Approvals** (`/admin/approvals`).

### Demo data (optional)

Fills a database with made-up people and work items so you can look around.
It refuses to run unless `DEMO_MODE=1` **and** the database name contains `demo`.

```bash
DEMO_MODE=1 DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/morning_demo node prisma/demo-seed.mjs
```

## Deploy with Docker

```bash
cp .env.example .env                 # fill in values; DATABASE_URL host is "db", REDIS_URL is redis://redis:6379
docker compose up -d --build
docker compose logs -f app
```

- The app listens on `127.0.0.1:3000`. Put a TLS reverse proxy (Caddy, Nginx, Traefik) in front of it.
- `NEXT_PUBLIC_*` values are baked into the build, so rebuild after changing them.
- Migrations run automatically when the container starts.
- The container runs read-only, without Linux capabilities; uploads go to `./uploads`.

### Scheduled jobs

Reminders and digests are plain HTTP endpoints under `/api/cron/*`. Call them from any scheduler:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-domain.example/api/cron/morning-digest
```

## Configuration

Every variable is listed with a comment in [`.env.example`](.env.example). Company-specific values (domain, HR e-mails, LINE OA, office location) are read in [`src/lib/site-config.ts`](src/lib/site-config.ts) and [`src/lib/geofence.ts`](src/lib/geofence.ts). Seller details printed on CRM documents are in [`src/lib/crm/company.ts`](src/lib/crm/company.ts): replace the placeholders with your company.

| Group | Variables |
|---|---|
| Required | `DATABASE_URL`, `INTERN_DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, `CRON_SECRET` |
| Infrastructure | `POSTGRES_PASSWORD`, `REDIS_URL` |
| Organisation | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_HR_EMAILS`, `NEXT_PUBLIC_OFFICE_LOCATIONS`, `NEXT_PUBLIC_OFFICE_RADIUS_M`, `NEXT_PUBLIC_JIRA_SITE`, `CRM_ALLOWED_EMAILS`, `OFFICE_IPS`, `APP_URL` |
| LINE | `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_LOGIN_CHANNEL_ID`, `LINE_EMPLOYEE_NOTIFICATIONS`, `NEXT_PUBLIC_LIFF_ID`, `NEXT_PUBLIC_LINE_OA_ID`, `NEXT_PUBLIC_LINE_OA_NAME` |
| Internship | `INTERN_APP_URL`, `INTERN_LINE_EMAIL_DOMAIN` |
| Integrations | `ANTHROPIC_API_KEY`, `NOTION_TOKEN`, `LARK_WEBHOOK_URL`, `FB_APP_ID`, `FB_APP_SECRET`, `FB_GRAPH_VERSION`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| Demo only | `DEMO_MODE`, `DEMO_LINK_SECRET`, `DEMO_ALLOWED_EMAILS` |

## Security notes

- **Access is default-deny.** `src/proxy.ts` checks the database session on every non-public path; pages that load data also call `requireActiveUser()`, and every Server Action calls `actionSession()`. Keep both layers when you add pages or actions.
- **Never commit `.env*`** (already in `.gitignore` and `.dockerignore`). Use long random values for `AUTH_SECRET`, `CRON_SECRET` and `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`; `AUTH_SECRET` also keys the project vault, so changing it makes stored vault entries unreadable.
- `NEXT_PUBLIC_*` values are visible in the browser. Do not put secrets there.
- Leave `DEMO_MODE` empty in real use; the demo sign-in link only works when it is `1`.
- Uploaded SVG/HTML files are served as downloads with a sandbox CSP.
- Keep Next.js up to date; check `pnpm audit` before deploying.

Found a security problem? Please report it privately to the maintainers instead of opening a public issue.

## Development notes

See [`CLAUDE.md`](CLAUDE.md) for the architecture (two databases, auth layers, cron, conventions). There is no automated test suite yet; run `pnpm lint` and `pnpm exec tsc --noEmit` before a pull request.

## License

[MIT](LICENSE) © 2026 1 man company. The Codelabs logo in `public/` identifies the original authors; please don't use it to imply endorsement of a fork.
