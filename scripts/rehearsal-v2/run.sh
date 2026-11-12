#!/bin/bash
# Ensayo local de la migración V2: reinicia la base LOCAL a la versión de
# producción, carga datos ficticios, migra a la última y compara.
# No toca ninguna base remota (siempre --local). Requiere Docker y `supabase start`.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${1:-/tmp/rehearsal-v2}"; mkdir -p "$OUT"
DB=$(supabase status -o json | python3 -c "import sys,json;print(json.load(sys.stdin)['DB_URL'])")
case "$DB" in *127.0.0.1*|*localhost*) ;; *) echo "La base no es local: $DB"; exit 1;; esac
supabase db reset --local --version 20261106031058 --no-seed
psql "$DB" -q -f scripts/rehearsal-v2/seed-prod-like.sql
psql "$DB" -q -f scripts/rehearsal-v2/snapshot.sql > "$OUT/before.txt"
supabase db dump --local --data-only -f "$OUT/before-data.sql"
supabase migration up --local
psql "$DB" -q -f scripts/rehearsal-v2/snapshot.sql > "$OUT/after.txt"
diff "$OUT/before.txt" "$OUT/after.txt" || true
