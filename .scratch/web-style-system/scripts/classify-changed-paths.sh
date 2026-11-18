#!/usr/bin/env bash
# Classify every path changed by the Web Style System migration (baseline..HEAD).
set -euo pipefail
cd "$(dirname "$0")/../../.."
# Classify the migration diff at its implementation head. The docs-only commit
# that carries this script/TSV is intentionally excluded.
head_rev="${1:-e7ff80a4f821958e9f51e1d032ee5bf51402d7bc}"
out=.scratch/web-style-system/evidence/final/changed-paths.tsv
printf 'status\tcategory\tpath\n' > "$out"
git diff --name-status "d554e8802254655506fa82b4b6c7a02ee4402a57..${head_rev}" | while IFS=$'\t' read -r status path; do
  # Rename/copy entries carry two paths; keep the destination.
  if [[ "$status" == R* || "$status" == C* ]]; then
    path="$path"
  fi
  case "$path" in
    apps/web/src/app/globals.css) category="style-retained" ;;
    apps/web/src/app/starter.css) category="style-removed" ;;
    apps/web/src/**/*.css) category="style-removed" ;;
    apps/web/src/components/ui/*) category="shared-primitive" ;;
    apps/web/src/app/e2e-fixtures/*) category="test-fixture" ;;
    apps/web/src/*) category="component-markup" ;;
    apps/web/e2e/*) category="test-evidence-spec" ;;
    .scratch/web-style-system/scripts/*) category="evidence-script" ;;
    .scratch/web-style-system/evidence/*) category="evidence" ;;
    .scratch/web-style-system/*) category="docs" ;;
    *) category="other" ;;
  esac
  printf '%s\t%s\t%s\n' "$status" "$category" "$path" >> "$out"
done
echo "wrote $out ($(($(wc -l < "$out") - 1)) paths)"
cut -f2 "$out" | tail -n +2 | sort | uniq -c
