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
- **Handbook** (company knowledge pages)
- **CEO / manager dashboards** and leaderboards
- **Projects** with files and an encrypted credentials vault (PIN-protected)
- **Content calendar** with optional Facebook Page auto-post
- **CRM** (customers, deals, documents, support) and **recruiting**
- **Internship module** (interns, mentors, logbook) on a second database
- **Integrations** (all optional): LINE Messaging/LIFF, Google Calendar/Gmail, Facebook Pages, Lark, SMTP, Anthropic (AI briefing)

## Install

Full step-by-step guide: **[docs/INSTALL.md](docs/INSTALL.md)** · ภาษาไทย: **[docs/INSTALL.th.md](docs/INSTALL.th.md)**

You need Node.js 22 + pnpm 10, PostgreSQL 16 (two databases), Redis 7 and a Google Workspace domain for sign-in.

**Local, in short:**

```bash
corepack enable && pnpm install
docker compose -f docker-compose.dev.yml up -d   # Postgres + Redis for development
cp .env.example .env                             # fill in the "Required" block
pnpm db:setup                                    # Prisma clients + migrations + intern tables
pnpm dev                                         # http://localhost:3000
```

**Server, in short:** fill in `.env`, then `docker compose up -d --build`. See the guide for the first admin, the intern tables, HTTPS and scheduled jobs ([`docs/crontab.example`](docs/crontab.example)).

## Project structure

```
src/app/          pages and API routes ((app)/ = signed-in area, api/cron = scheduled jobs)
src/components/   UI, one folder per feature (tasks/, projects/, layout/, common/, ui/, …)
src/lib/          server logic: actions/ (all writes), integrations/, and per-feature helpers
prisma/           two schemas (main + intern), migrations, demo seed
docker/, docs/, scripts/   database init, guides, cron helper
```

Details and "where does new code go": **[docs/STRUCTURE.md](docs/STRUCTURE.md)**.

## Configuration

Every variable is listed with a comment in [`.env.example`](.env.example). Company-specific values (domain, HR e-mails, LINE OA, office location) are read in [`src/lib/site-config.ts`](src/lib/site-config.ts) and [`src/lib/checkin/geofence.ts`](src/lib/checkin/geofence.ts). Seller details printed on CRM documents are in [`src/lib/crm/company.ts`](src/lib/crm/company.ts): replace the placeholders with your company.

| Group | Variables |
|---|---|
| Required | `DATABASE_URL`, `INTERN_DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, `CRON_SECRET` |
| Infrastructure | `POSTGRES_PASSWORD`, `REDIS_URL` |
| Organisation | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_HR_EMAILS`, `NEXT_PUBLIC_OFFICE_LOCATIONS`, `NEXT_PUBLIC_OFFICE_RADIUS_M`, `CRM_ALLOWED_EMAILS`, `OFFICE_IPS`, `APP_URL` |
| LINE | `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LINE_LOGIN_CHANNEL_ID`, `LINE_EMPLOYEE_NOTIFICATIONS`, `NEXT_PUBLIC_LIFF_ID`, `NEXT_PUBLIC_LINE_OA_ID`, `NEXT_PUBLIC_LINE_OA_NAME` |
| Internship | `INTERN_APP_URL`, `INTERN_LINE_EMAIL_DOMAIN` |
| Integrations | `ANTHROPIC_API_KEY`, `LARK_WEBHOOK_URL`, `FB_APP_ID`, `FB_APP_SECRET`, `FB_GRAPH_VERSION`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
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

See [`docs/STRUCTURE.md`](docs/STRUCTURE.md) for the folder map and [`CLAUDE.md`](CLAUDE.md) for the architecture (two databases, auth layers, cron, conventions). There is no automated test suite yet; run `pnpm check` (type check + lint) before a pull request.

## License

[MIT](LICENSE) © 2026 1 man company. The Codelabs logo in `public/` identifies the original authors; please don't use it to imply endorsement of a fork.
