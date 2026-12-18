FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl wget
WORKDIR /app
RUN corepack enable

# Build
FROM base AS builder
COPY package.json pnpm-lock.yaml .npmrc* ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm prisma generate --schema=./prisma/schema.prisma
RUN pnpm prisma generate --schema=./prisma/intern-schema.prisma
# NEXT_PUBLIC_* values are inlined into the client bundle at build time,
# so they must be passed as build args (docker-compose reads them from .env).
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_APP_NAME
ARG NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN
ARG NEXT_PUBLIC_HR_EMAILS
ARG NEXT_PUBLIC_JIRA_SITE
ARG NEXT_PUBLIC_LIFF_ID
ARG NEXT_PUBLIC_LINE_OA_ID
ARG NEXT_PUBLIC_LINE_OA_NAME
ARG NEXT_PUBLIC_OFFICE_LOCATIONS
ARG NEXT_PUBLIC_OFFICE_RADIUS_M
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV NEXT_PUBLIC_APP_NAME=${NEXT_PUBLIC_APP_NAME}
ENV NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=${NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN}
ENV NEXT_PUBLIC_HR_EMAILS=${NEXT_PUBLIC_HR_EMAILS}
ENV NEXT_PUBLIC_JIRA_SITE=${NEXT_PUBLIC_JIRA_SITE}
ENV NEXT_PUBLIC_LIFF_ID=${NEXT_PUBLIC_LIFF_ID}
ENV NEXT_PUBLIC_LINE_OA_ID=${NEXT_PUBLIC_LINE_OA_ID}
ENV NEXT_PUBLIC_LINE_OA_NAME=${NEXT_PUBLIC_LINE_OA_NAME}
ENV NEXT_PUBLIC_OFFICE_LOCATIONS=${NEXT_PUBLIC_OFFICE_LOCATIONS}
ENV NEXT_PUBLIC_OFFICE_RADIUS_M=${NEXT_PUBLIC_OFFICE_RADIUS_M}
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
# Strip devDependencies here (in the builder) so the runner can COPY --chown an
# already-pruned, already-owned tree — avoids a separate, pathologically slow
# `chown -R /app` pass over the whole node_modules tree in the runner stage.
RUN pnpm prune --prod

# Runtime — use the (pruned) builder output
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV CI=true

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# Full pruned source tree from builder — ownership set during the copy itself
# (COPY --chown), so no separate `chown -R` pass is needed.
COPY --from=builder --chown=nextjs:nodejs /app ./

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy --schema=./prisma/schema.prisma && ./node_modules/.bin/next start"]
