#!/usr/bin/env sh
set -eu

BASE_DIR=$(cd "$(dirname "$0")/.." && pwd)
APP_NAME=${APP_NAME:-"family-genealogy-site"}
TAG=${TAG:-"$(date +"%Y%m%d-%H%M%S")"}
IMAGE="${APP_NAME}:${TAG}"
ARCHIVE_DIR=${ARCHIVE_DIR:-"$BASE_DIR/releases"}
ARCHIVE_BASENAME=${ARCHIVE_BASENAME:-"${APP_NAME}_${TAG}.tar"}
ARCHIVE_PATH="${ARCHIVE_DIR}/${ARCHIVE_BASENAME}"
COMPRESS=${COMPRESS:-"true"}

if ! command -v docker >/dev/null 2>&1; then
  echo "docker command not found"
  exit 1
fi

mkdir -p "$ARCHIVE_DIR"
cd "$BASE_DIR"

docker build -t "$IMAGE" -t "${APP_NAME}:latest" .
docker save -o "$ARCHIVE_PATH" "$IMAGE"

if [ "$COMPRESS" = "true" ]; then
  gzip -f "$ARCHIVE_PATH"
  ARCHIVE_PATH="${ARCHIVE_PATH}.gz"
fi

cat <<MSG
Image export completed.
Image: $IMAGE
Archive: $ARCHIVE_PATH
MSG
