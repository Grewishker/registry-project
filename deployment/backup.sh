#!/bin/sh
set -eu
umask 077

cd "$(dirname "$0")/.."
set -a
. ./.env.lan
set +a

backup_dir=${1:-./backups}
mkdir -p "$backup_dir"
timestamp=$(date +%Y%m%d-%H%M%S)
database_tmp="$backup_dir/.registry-$timestamp.sql.tmp"
media_tmp="$backup_dir/.media-$timestamp.tar.gz.tmp"
trap 'rm -f "$database_tmp" "$media_tmp"' EXIT

docker compose --env-file .env.lan exec -T database \
  pg_dump -U "${POSTGRES_USER:-registry}" -d "${POSTGRES_DB:-registry}" \
  > "$database_tmp"
docker compose --env-file .env.lan exec -T backend \
  python -c 'import sys, tarfile; archive = tarfile.open(fileobj=sys.stdout.buffer, mode="w:gz"); archive.add("/app/media", arcname="media"); archive.close()' \
  > "$media_tmp"

mv "$database_tmp" "$backup_dir/registry-$timestamp.sql"
mv "$media_tmp" "$backup_dir/media-$timestamp.tar.gz"
trap - EXIT
printf 'Created database and media backups in %s\n' "$backup_dir"
