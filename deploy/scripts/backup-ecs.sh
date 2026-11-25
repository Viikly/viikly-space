#!/usr/bin/env bash
set -euo pipefail

# WAL-consistent SQLite backup + uploaded assets backup for Viikly ECS
DATA_DIR="${DATA_DIR:-/var/lib/viikly}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/viikly}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

STAMP="$(date +%Y%m%d-%H%M%S)"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

mkdir -p "$BACKUP_DIR"

if [ -f "$DATA_DIR/viikly.db" ]; then
  node -e '
    const { DatabaseSync, backup } = require("node:sqlite");
    (async () => {
      const src = new DatabaseSync(process.argv[1], { readOnly: true });
      try {
        await backup(src, process.argv[2]);
      } finally {
        src.close();
      }
    })();
  ' "$DATA_DIR/viikly.db" "$WORK_DIR/viikly.db"
fi

if [ -d "$DATA_DIR/uploads" ]; then
  cp -a "$DATA_DIR/uploads" "$WORK_DIR/uploads"
else
  mkdir -p "$WORK_DIR/uploads"
fi

ARCHIVE_PATH="$BACKUP_DIR/viikly-backup-$STAMP.tar.gz"
tar -czf "$ARCHIVE_PATH" -C "$WORK_DIR" .
chmod 600 "$ARCHIVE_PATH"

find "$BACKUP_DIR" -name 'viikly-backup-*.tar.gz' -type f -mtime +"$RETENTION_DAYS" -delete

echo "Backup completed: $ARCHIVE_PATH"
