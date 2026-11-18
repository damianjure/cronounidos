#!/usr/bin/env bash
# Ayudas para la pasada en el celular (plan: docs/PLAN-PASADA-ANDROID-2.md §1 y §9).
#   scripts/pasada-adb.sh reverse   # rearma adb reverse de 3000, 54321 y 54324 (se cae al reconectar)
#   scripts/pasada-adb.sh reloj     # compara hora del teléfono, de la Mac y de Colima (Buenos Aires)
set -euo pipefail
case "${1:-}" in
  reverse)
    adb devices | sed -n '2,$p' | grep -q 'device$' || { echo "No hay teléfono conectado en modo depuración." >&2; exit 1; }
    for port in 3000 54321 54324; do adb reverse "tcp:$port" "tcp:$port"; done
    adb reverse --list
    ;;
  reloj)
    echo "Buenos Aires (Mac):    $(TZ=America/Argentina/Buenos_Aires date '+%F %T %Z')"
    if command -v colima >/dev/null && colima status >/dev/null 2>&1; then
      echo "Buenos Aires (Colima): $(colima ssh -- env TZ=America/Argentina/Buenos_Aires date '+%F %T %Z' 2>/dev/null || echo 'no disponible')"
    else
      echo "Colima: apagado."
    fi
    if adb devices | sed -n '2,$p' | grep -q 'device$'; then
      echo "Buenos Aires (celu):   $(adb shell 'TZ=America/Argentina/Buenos_Aires date "+%F %T %Z"' | tr -d '\r')"
    else
      echo "Teléfono: no conectado."
    fi
    echo "Si difieren más de ~30 s, corregir antes de probar los recordatorios (ventanas ART/UTC)."
    ;;
  *) echo "Uso: $0 reverse|reloj" >&2; exit 2 ;;
esac
