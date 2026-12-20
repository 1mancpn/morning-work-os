#!/bin/sh
# Call one Morning scheduled job:  scripts/cron-call.sh morning-digest
# Reads MORNING_URL and CRON_SECRET from $MORNING_CRON_ENV (default /etc/morning-cron.env),
# so the secret never appears in the crontab or the process list.
set -eu
JOB="${1:?usage: cron-call.sh <job-name>}"
ENV_FILE="${MORNING_CRON_ENV:-/etc/morning-cron.env}"
# shellcheck disable=SC1090
. "$ENV_FILE"
: "${MORNING_URL:?MORNING_URL missing in $ENV_FILE}"
: "${CRON_SECRET:?CRON_SECRET missing in $ENV_FILE}"
printf 'header = "Authorization: Bearer %s"\n' "$CRON_SECRET" \
  | curl -fsS -m 120 -K - "$MORNING_URL/api/cron/$JOB"
