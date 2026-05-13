#!/usr/bin/env sh
set -eu

BASE_DIR=$(cd "$(dirname "$0")/.." && pwd)
BACKUP_ROOT="$BASE_DIR/backups"
TIMESTAMP=$(date +"%Y%m%d-%H%M%S")
TARGET_DIR="$BACKUP_ROOT/$TIMESTAMP"
DATA_DIR=${DATA_DIR:-"$BASE_DIR/data"}
DB_FILE_PATH=${DB_FILE_PATH:-"$DATA_DIR/dev.db"}
UPLOAD_DIR=${UPLOAD_DIR:-"$DATA_DIR/uploads"}

mkdir -p "$TARGET_DIR"

if [ -f "$DB_FILE_PATH" ]; then
  cp "$DB_FILE_PATH" "$TARGET_DIR/dev.db"
fi

if [ -f "$BASE_DIR/dev.db" ]; then
  cp "$BASE_DIR/dev.db" "$TARGET_DIR/legacy-dev.db"
fi

if [ -f "$BASE_DIR/prisma/dev.db" ]; then
  cp "$BASE_DIR/prisma/dev.db" "$TARGET_DIR/legacy-prisma-dev.db"
fi

if [ -d "$UPLOAD_DIR" ]; then
  cp -R "$UPLOAD_DIR" "$TARGET_DIR/uploads"
fi

cp "$BASE_DIR/.env.example" "$TARGET_DIR/.env.example"

cat <<MSG
Backup completed.
Location: $TARGET_DIR
MSG
