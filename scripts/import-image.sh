#!/usr/bin/env sh
set -eu

ARCHIVE_INPUT=${1:-${IMAGE_ARCHIVE:-}}
APP_NAME=${APP_NAME:-"family-genealogy-site"}

if [ -z "$ARCHIVE_INPUT" ]; then
  cat <<MSG
Usage:
  sh scripts/import-image.sh /path/to/image.tar.gz

Or set IMAGE_ARCHIVE environment variable.
MSG
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "docker command not found"
  exit 1
fi

if [ ! -f "$ARCHIVE_INPUT" ]; then
  echo "archive not found: $ARCHIVE_INPUT"
  exit 1
fi

case "$ARCHIVE_INPUT" in
  *.tar.gz|*.tgz)
    gunzip -c "$ARCHIVE_INPUT" | docker load
    ;;
  *.tar)
    docker load -i "$ARCHIVE_INPUT"
    ;;
  *)
    echo "unsupported archive format: $ARCHIVE_INPUT"
    echo "expected .tar, .tar.gz or .tgz"
    exit 1
    ;;
esac

echo "Imported images:"
docker images | grep "$APP_NAME" || true
