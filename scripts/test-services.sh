#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
project_name="support-desk-lite-test"
compose_file="$repo_root/compose.test.yaml"
test_database_url="postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test"

cd "$repo_root"

case "${1:-}" in
  up)
    docker compose --project-name "$project_name" --file "$compose_file" up --detach --wait
    DATABASE_URL="$test_database_url" corepack pnpm --filter @repo/db db:migrate
    ;;
  down)
    docker compose --project-name "$project_name" --file "$compose_file" down --volumes --remove-orphans
    ;;
  *)
    printf 'Usage: bash scripts/test-services.sh {up|down}\n' >&2
    exit 2
    ;;
esac
