#!/usr/bin/env sh
set -eu

: "${DATA_DIR:=/app/data}"
: "${DB_FILE_PATH:=${DATA_DIR}/dev.db}"
: "${UPLOAD_DIR:=${DATA_DIR}/uploads}"

if [ -z "${DATABASE_URL:-}" ]; then
  export DATABASE_URL="file:${DB_FILE_PATH}"
fi

mkdir -p "$(dirname "$DB_FILE_PATH")" "$UPLOAD_DIR"

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  pnpm prisma migrate deploy
fi

if [ "${RUN_DB_SEED:-false}" = "true" ]; then
  pnpm prisma db seed
fi

exec "$@"
