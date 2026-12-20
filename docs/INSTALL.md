# Installing Morning

> ภาษาไทย: [INSTALL.th.md](INSTALL.th.md)

There are two ways to run Morning:

| | Local (`pnpm dev`) | Server (Docker) |
|---|---|---|
| For | Trying it out, development | Real use by your team |
| App runs | On your machine | In a container |
| Database | `docker-compose.dev.yml` or your own Postgres | Bundled Postgres in `docker-compose.yml` |
| Time | ~10 minutes | ~20 minutes plus DNS / TLS |

## 1. What you need

- **Node.js 22** and **pnpm 10**: run `corepack enable` once and pnpm comes with Node.
- **PostgreSQL 16** with **two databases**: the main one and one for the Internship module. The Docker files create both for you.
- **Redis 7** (used by the content / Facebook pages). Also included in the Docker files.
- **A Google Workspace domain.** Sign-in is Google only and limited to one Workspace domain; personal `@gmail.com` accounts are refused.
- Docker with Compose, if you use the Docker setup or the local database file.

## 2. Create the Google sign-in client

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create or pick a project.
2. **APIs & Services → OAuth consent screen**: choose **Internal** (only your Workspace can sign in).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.**
4. Add these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google` (local)
   - `https://<your-domain>/api/auth/callback/google` (server)
5. Copy the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

## 3. Local install

```bash
git clone <repo-url> morning && cd morning
corepack enable
pnpm install

# Postgres + Redis in Docker (skip if you already have them)
docker compose -f docker-compose.dev.yml up -d

cp .env.example .env
```

Fill in `.env`. For the local database above:

```bash
DATABASE_URL=postgresql://morning:morning@localhost:5432/morning
INTERN_DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_intern
REDIS_URL=redis://localhost:6379
AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=your-domain.example
AUTH_GOOGLE_ID=...            # from step 2
AUTH_GOOGLE_SECRET=...
AUTH_SECRET=...               # openssl rand -base64 32
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=...   # openssl rand -base64 32
CRON_SECRET=...               # openssl rand -base64 32
```

Using your own Postgres instead? Create two empty databases first, e.g. `createdb morning && createdb morning_intern`.

Then create the tables and start:

```bash
pnpm db:setup   # generate both Prisma clients, run migrations, create the intern tables
pnpm dev        # http://localhost:3000
```

## 4. Make yourself the first admin

The first person to sign in becomes `PENDING`. Sign in once, then promote yourself in the database:

```bash
# with docker-compose.dev.yml
docker compose -f docker-compose.dev.yml exec db \
  psql -U morning -d morning -c "UPDATE \"User\" SET role='ADMIN', status='APPROVED', active=true WHERE email='you@your-domain.example';"
```

Sign out and in again. From now on, approve new people in **Admin → Approvals** (`/admin/approvals`).

## 5. Demo data (optional)

Fills a database with made-up people and work so you can look around. It refuses to run unless `DEMO_MODE=1` **and** the database name contains `demo`, so it can't touch a real database.

```bash
createdb morning_demo     # or: docker compose -f docker-compose.dev.yml exec db createdb -U morning morning_demo
DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_demo pnpm db:migrate
DEMO_MODE=1 DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_demo pnpm db:seed:demo
```

## 6. Server install with Docker

```bash
git clone <repo-url> /opt/morning && cd /opt/morning
cp .env.example .env
```

In `.env` set at least the **Required** block, plus:

```bash
POSTGRES_PASSWORD=<long random password>
DATABASE_URL=postgresql://morning:<POSTGRES_PASSWORD>@db:5432/morning
INTERN_DATABASE_URL=postgresql://morning:<POSTGRES_PASSWORD>@db:5432/morning_intern
REDIS_URL=redis://redis:6379
AUTH_URL=https://<your-domain>
NEXT_PUBLIC_APP_URL=https://<your-domain>
```

Start it:

```bash
docker compose up -d --build
docker compose logs -f app       # wait for "Ready"
```

- On the first start Postgres creates both databases (`docker/postgres-init/`), and the app applies the main migrations by itself.
- Create the Internship tables once (and again when `prisma/intern-schema.prisma` changes):

  ```bash
  docker compose exec app ./node_modules/.bin/prisma db push --skip-generate --schema=./prisma/intern-schema.prisma
  ```

- If your Postgres volume already existed before this setup, create the intern database yourself: `docker compose exec db createdb -U morning morning_intern`.
- The app listens on `127.0.0.1:3000` only. Put a TLS reverse proxy in front, for example Caddy:

  ```
  morning.your-domain.example {
    reverse_proxy 127.0.0.1:3000
  }
  ```

- Make the first admin as in step 4, with `docker compose exec db psql -U morning -d morning -c "..."`.

## 7. Scheduled jobs (reminders, digests)

Reminders and digests are HTTP endpoints under `/api/cron/*`. Nothing calls them until you add a scheduler. Use [`crontab.example`](crontab.example) with [`scripts/cron-call.sh`](../scripts/cron-call.sh), which keeps `CRON_SECRET` out of the crontab:

```bash
sudo install -m 600 /dev/null /etc/morning-cron.env
sudoedit /etc/morning-cron.env      # MORNING_URL=https://<your-domain>  CRON_SECRET=<same as .env>
crontab -e                          # paste the lines you want from docs/crontab.example
```

## 8. Updating

```bash
git pull
docker compose up -d --build        # main migrations run on start
# only if prisma/intern-schema.prisma changed:
docker compose exec app ./node_modules/.bin/prisma db push --skip-generate --schema=./prisma/intern-schema.prisma
```

`NEXT_PUBLIC_*` values are built into the app, so rebuild after changing them.

## 9. Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run locally on http://localhost:3000 |
| `pnpm build` / `pnpm start` | Production build / run it |
| `pnpm db:setup` | `db:generate` + `db:migrate` + `db:push:intern` in one go |
| `pnpm db:generate` | Generate both Prisma clients (after editing a schema) |
| `pnpm db:migrate` | Apply main database migrations |
| `pnpm db:migrate:dev` | Create a new migration after editing `prisma/schema.prisma` |
| `pnpm db:push:intern` | Create / update the Internship tables |
| `pnpm db:seed:demo` | Fill a `*demo*` database with made-up data |
| `pnpm check` | Type check + lint (run before a pull request) |

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| Google says "access blocked" or you're sent back to `/login` | Use an account in `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`; personal Gmail is refused. Check the redirect URI in step 2. |
| Stuck on `/onboarding` | Your account is `PENDING`; do step 4 or ask an admin. |
| `Environment variable not found: DATABASE_URL` from Prisma | The Prisma CLI reads `.env`, not `.env.local`. |
| `/internship` errors with "table does not exist" | Run `pnpm db:push:intern` (or the Docker command in step 6). |
| Content / Facebook pages fail | Redis isn't reachable; check `REDIS_URL`. |
| "Failed to find Server Action" after a deploy | Keep `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` the same between deploys. |
| A changed `NEXT_PUBLIC_*` value doesn't show | Rebuild: `docker compose up -d --build`. |
