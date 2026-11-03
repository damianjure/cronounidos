# Gates A/B de producción — 29/10/2026 · solo lectura

Consultas de lectura sobre Vercel y Supabase de producción, ~18:50 (Argentina). No se cambió código, datos, variables, migraciones ni tráfico.

## Gate A — Fuente y destino

| Ítem | Estado observado |
|---|---|
| `main` en GitHub | `d756c11` |
| Deployment Production en Vercel | `dpl_7dvX18UNvqA4vxL97NTUwF6uxavv`, Ready, commit `d756c11` (rama `main`, fuente git), creado 29/10 01:16 |
| Dominios | `unidos.digital`, `www.unidos.digital` (alias del deployment) |
| Proyecto Vercel | `crono-unidos`, Next.js, Node 24.x, región `gru1` |
| Branch protection | No disponible (repo privado en plan Free): GitHub **no impide** mergear con CI en rojo |
| Deploy automático | `vercel.json` no lo desactiva: un merge a `main` despliega Production |
| PR candidato | [#31](https://github.com/damianjure/cronounidos/pull/31), draft; contiene #24/#25 y el QA |
| CI | Actions no inicia jobs por facturación; `ci.yml` reproducido localmente (ver `CIERRE-PENDIENTES-LOCALES-2026-10-29.md`) |

Variables Production presentes (solo nombres; valores no leídos): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_BASE_PATH`, `APP_URL`, `SUPABASE_SECRET_KEY`, `FEEDBACK_EMAIL_ENABLED`, `FEEDBACK_FROM_EMAIL`, `FEEDBACK_WORKER_SECRET`, `BREVO_API_KEY`, `GOOGLE_AUTH_ENABLED`. Coinciden con la tabla del gate C. La branch no agrega variables nuevas.

## Gate B — Base de producción

| Ítem | Estado observado |
|---|---|
| Proyecto | `ivmhgizuofxdvvvzdxnl` «Crono Unidos», `sa-east-1`, `ACTIVE_HEALTHY`, PostgreSQL 17.11 |
| Ledger | **83 migraciones**, idéntico a `main`; ninguna solo-remota |
| Pendientes | **Exactamente las 23** de esta rama (`20261030100000` … `20261031100600`); sin huecos ni historia faltante |
| Volumen | 2 organizaciones, 7 usuarios, 21 personas, 11 reuniones (7 borrador, 1 publicada, 3 finalizadas), 0 objetos Storage, base 24 MB |
| Reuniones próximas | **sáb 31/10 18:00** (1), vie 06/11 08:50 (2), sáb 07/11 09:00 (2) |
| `pg_cron` | `crono-unidos-feedback-dispatch` y `crono-unidos-feedback-email` cada minuto; `crono-unidos-assignment-reminders` diario 12:00 UTC; todos activos |
| Outbox email | 2 `accepted`, ninguno pendiente |
| Advisors de seguridad | Sin hallazgos nuevos: funciones `SECURITY DEFINER` ejecutables por `authenticated` (diseño por RPC) y tablas `private` con RLS sin políticas (intencional). Anotar: **«Leaked password protection» desactivado** en Auth |

### Respaldo — tomado y verificado (29/10 23:01)

Después de que el propietario logueó la CLI en la cuenta correcta, los tres dumps se tomaron sin contraseña desde el repo (vía el pooler IPv4) y quedaron en `~/Documents/Crono-respaldos/produccion-2026-10-29/` con permisos 0600:

| Archivo | Bytes | SHA-256 |
|---|---|---|
| `roles.sql` | 431 | `0decd601faa70260a3a31e8ce63208cc4a4c1f99921bc6f3ed4faf1cd980da3a` |
| `schema.sql` | 407449 | `68d1deaf3602fd39f584964a8f2ebde5e0d0c5a627222dd14a2342f4e7bb4e99` |
| `data.sql` | 260408 | `5897fbcd84669cdad711f33fbc90507db4fa58c17fc9a1d4576bd503ae7b4a65` |

Restaurados localmente: conteos de negocio y Auth idénticos a producción. Límites y pasos extra de restauración: [runbook](../RUNBOOK-VENTANA-RELEASE.md), sección 1. **Pendiente: una copia fuera de la Mac.**

#### Intento inicial (histórico)

`supabase db dump --linked` falló con 403: la CLI local está logueada en **otra cuenta** de Supabase, que no ve este proyecto. Ingresar la contraseña de la base o cambiar de cuenta corresponde al propietario. Carpeta preparada, fuera de Git y de `/tmp`, con permisos 0700: `~/Documents/Crono-respaldos/produccion-2026-10-29/`.

Con la cuenta correcta (`supabase login`) o con la contraseña de la base (`-p`), desde la raíz del repo:

```sh
supabase db dump --linked --role-only -f ~/Documents/Crono-respaldos/produccion-2026-10-29/roles.sql
supabase db dump --linked -f ~/Documents/Crono-respaldos/produccion-2026-10-29/schema.sql
supabase db dump --linked --data-only --use-copy -f ~/Documents/Crono-respaldos/produccion-2026-10-29/data.sql
```

Storage está vacío, así que no hay bytes que respaldar aparte. Después hay que restaurar los tres archivos en un stack local aislado y comparar conteos, igual que en el ensayo de auditoría, antes de considerarlo un respaldo verificado.

## Lectura para la ventana

- La base está limpia y alineada: aplicar 23 migraciones sobre 83, sin reconciliación.
- El volumen es chico, así que la migración debería tardar segundos. El riesgo real es el desfase app/SQL de las 4 RPC, no el tiempo de ejecución.
- La ventana natural es **antes del sáb 31/10 18:00**, o entre esa reunión y el vie 06/11. Hay que evitar el horario de las reuniones, los cron de feedback (corren cada minuto pero no generan solicitudes sin cierres recientes) y el recordatorio diario de las 12:00 UTC.
- Faltan: respaldo verificado (arriba), ensayo de upgrade desde una copia real de producción (gate D.3) y acordar la ventana.
