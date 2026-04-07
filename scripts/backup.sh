#!/usr/bin/env sh
set -eu

BASE_DIR=$(cd "$(dirname "$0")/.." && pwd)
BACKUP_ROOT="$BASE_DIR/backups"
TIMESTAMP=$(date +"%Y%m%d-%H%M%S")
TARGET_DIR="$BACKUP_ROOT/$TIMESTAMP"

mkdir -p "$TARGET_DIR"

if [ -f "$BASE_DIR/dev.db" ]; then
  cp "$BASE_DIR/dev.db" "$TARGET_DIR/dev.db"
fi

if [ -f "$BASE_DIR/prisma/dev.db" ]; then
  cp "$BASE_DIR/prisma/dev.db" "$TARGET_DIR/prisma-dev.db"
fi

if [ -d "$BASE_DIR/uploads" ]; then
  cp -R "$BASE_DIR/uploads" "$TARGET_DIR/uploads"
fi

cp "$BASE_DIR/.env.example" "$TARGET_DIR/.env.example"

cat <<MSG
Backup completed.
Location: $TARGET_DIR
MSG
