# Runbook de la ventana de release — PR #31

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](CONSOLIDACION-DOCUMENTAL.md).


Preparado el 29/10/2026 a partir del ensayo local de upgrade y de los [gates A/B](archivo/GATES-AB-PRODUCCION-2026-10-29.md). **No autoriza ejecutar nada.** La ventana, el destino y cada paso remoto necesitan confirmación del propietario en el momento.

## 1. Ensayo de upgrade (29/10, local)

Stack descartable con **exactamente las 83 migraciones de `main`** (`d756c11`), es decir, el estado actual de producción. Los datos se generaron con la app vieja: su suite autenticada corrió sin teardown y dejó 2 organizaciones, 19 usuarios, 28 personas, 22 asignaciones y 100 reuniones. Después se aplicaron las 23 migraciones con `supabase migration up`, como upgrade y sin reset.

| Verificación | Resultado |
|---|---|
| Upgrade 83 → 106 | Exit 0 en **0,5 s**; ledger 106 |
| Conservación | Las 101 tablas existentes mantienen **exactamente** sus conteos de filas; aparecen 14 tablas nuevas (áreas, repertorio, material, `participant_events`, etc.) |
| App vieja sobre base vieja (línea base) | 62 aprobadas / 3 fallos / 1 omitida. Los 3 fallos son los pasos de vivo obsoletos que corrige esta rama |
| **App vieja sobre base nueva** (la brecha) | 61 aprobadas / 4 fallos: los mismos 3 más `flows.spec.ts:192`, que es un artefacto del ensayo (ver abajo). **Ningún fallo atribuible al upgrade** en lo que cubre la suite |
| App nueva sobre base actualizada | 63 aprobadas / 2 fallos (`flows.spec.ts:192`, artefacto del ensayo) / 1 omitida; teardown real limpio sobre datos acumulados |

**Artefacto `flows.spec.ts:192`.** La página de catálogos lista como máximo 100 reuniones (`.limit(100)`, ordenadas por fecha descendente). Tras tres suites seguidas sin limpieza, la reunión que crea el test (fecha 17/11) quedó fuera del listado. No depende del upgrade y no afecta a producción, que tiene 11 reuniones. Sí es un límite real de UX («aplicar plantilla a reuniones existentes» solo ofrece las 100 más futuras) y queda anotado como mejora.

**Límite del ensayo.** Los datos generados no tenían `block_participants` (0 filas), así que el camino del baseline de participantes no se ejercitó acá. Sí se probó en la auditoría del 29/10 (upgrade 83 → 105 con un participante confirmado, que conservó estado y recibió versión 1 y un único evento Baseline). Producción probablemente tiene participantes: el respaldo restaurado (precondición 1) permite repetir el ensayo con esos datos reales.

### Orden: migrar primero, después la app

- **App nueva sobre base vieja: descartado.** Llama 30 RPC que no existen en las 83 (áreas, música, repertorio, material, pedidos) y las firmas nuevas de participantes.
- **Base nueva con la app vieja: degradación acotada.** En la app vieja solo fallan dos acciones, porque sus firmas se reemplazaron: **confirmar participante** (`confirm_participant` con 3 argumentos) y **quitar participante** (`remove_block_participant` con 1). Todo lo demás que cubre la suite sigue funcionando. La app vieja no lee `block_parts` directamente.
- Ese mismo estado, app vieja con base nueva, es también el **rollback de app** disponible.

### Ensayo con datos reales de producción (29/10, 23:10)

Respaldo de producción (sección 2.1) restaurado en un stack local descartable como `supabase_admin`: **todas las tablas de negocio y de Auth coinciden exactamente** con los conteos leídos en producción. El ledger se reconstruyó **solo en ese stack local** con las 83 versiones de `main`.

| Verificación | Resultado |
|---|---|
| Upgrade 83 → 106 sobre datos reales | 23 migraciones en **0,3 s**, exit 0; conteos de todas las tablas idénticos; firmas `confirm_participant(4)`, `remove_block_participant(2)`, `save_repertoire(4)`, `mark_material_prepared(3)` |
| App nueva sobre esos datos | 59 aprobadas / 6 fallos / 1 omitida. Los 6 fallos se deben a objetos de plataforma que el dump no trae (abajo), no al upgrade |
| Datos reales tras suite y teardown | Sin cambios: solo se tocaron la org fixture, su admin y las sesiones de Auth |
| Participantes | Producción tiene **0** `block_participants`: el baseline de participantes no tiene filas que convertir |

Los volúmenes del stack restaurado se borraron al terminar, para no dejar copias de los datos personales.

### Lo que `supabase db dump` no respalda

El dump excluye los esquemas administrados (`auth`, `storage`, `realtime`, `cron`, `vault`). Una restauración **también** tiene que recrear:

1. Triggers sobre `auth.users`: `on_auth_user_created` (crea el perfil; sin él, los usuarios nuevos quedan sin perfil) y `sync_auth_email`. Están en `20261014033407_foundation.sql` y `20261014035003_access_management.sql`.
2. Políticas de `storage.objects` del bucket `crono-resources` (`20261014180153`, `20261016024704`).
3. Políticas de `realtime.messages` para el broadcast del vivo (`20261028090000_live_broadcast.sql`).
4. Jobs de `pg_cron` (`20261016192417`, `20261016211147`, `20261022120100`) y los secretos de Vault que usan, que vuelve a cargar el propietario.
5. La restauración requiere `supabase_admin` (o el rol equivalente del entorno), porque `roles.sql` ajusta roles reservados.

Esto **no afecta a la ventana**: el upgrade no restaura nada. Sí aplica si hubiera que recuperar desde el respaldo.

## 2. Precondiciones (todas obligatorias)

1. ✅ **Respaldo de producción tomado y verificado** (29/10 23:01): `roles.sql`, `schema.sql` y `data.sql` en `~/Documents/Crono-respaldos/produccion-2026-10-29/` (0600), restaurados con conteos idénticos. **Falta: una copia fuera de la Mac.** Si hay escrituras en producción antes de la ventana, conviene repetir el respaldo ese mismo día.
2. ✅ **Ensayo con datos reales** (sección 1).
3. **CI del PR #31 en verde** o la reproducción local vigente sobre la SHA final, sin commits de código posteriores.
4. **Ventana acordada:** fuera de reuniones (próximas: sáb 31/10 18:00, vie 06/11 08:50, sáb 07/11 09:00), lejos de las 12:00 UTC (recordatorio diario) y con aviso a quienes editan.
5. ✅ **CLI de Supabase logueada en la cuenta dueña de `ivmhgizuofxdvvvzdxnl`** (29/10).

## 3. Secuencia en la ventana

Duración estimada: 10–15 minutos. La brecha (pasos 3–5) dura unos 2 minutos.

1. **Congelar:** avisar a quienes editan que no confirmen ni quiten participantes durante la ventana. No hay modo mantenimiento implementado.
2. **Dry-run:** `supabase db push --linked --dry-run`. Tiene que listar **exactamente las 23** migraciones `20261030100000` … `20261031100600`. Si aparece otra cosa, abortar; nunca usar `migration repair` para silenciarlo.
3. **Migrar:** `supabase db push --linked`. Verificar que el ledger tenga 106 y las firmas nuevas:
   ```sql
   select p.proname, pg_get_function_identity_arguments(p.oid)
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in
     ('confirm_participant','remove_block_participant','save_repertoire','mark_material_prepared');
   ```
   Esperado: 4, 2, 4 y 3 argumentos. Recargar la API con `notify pgrst, 'reload schema';`.
4. **Desplegar:** marcar el PR #31 como *ready* y mergearlo. Vercel despliega `main` solo.
5. **Confirmar el deployment:** Vercel en estado Ready, **SHA del merge**, alias `unidos.digital` y `/crono` respondiendo con el build nuevo (no basta con un 200).
6. **Smoke (gate E, mínimo):**
   - Anónimo: solo reuniones publicadas.
   - Admin: abrir el editor y guardar.
   - Confirmar y quitar un participante en una reunión de prueba.
   - Repertorio: guardar.
   - Material: marcar preparado.
   - Vivo: abrir el control.
   - `/crono` instalado como PWA: recargar y ver la versión nueva.
7. **Cerrar:** avisar que terminó y pedir a quienes tengan la PWA abierta que recarguen. Registrar SHA, deployment, migraciones y resultados en `STATUS.md`.

## 4. Si algo sale mal

| Situación | Acción |
|---|---|
| El dry-run muestra algo distinto de las 23 | Abortar antes de migrar. No reparar el ledger. |
| Falla una migración | `db push` aplica cada archivo en su transacción: las anteriores quedan aplicadas. Diagnosticar y hacer **forward-fix** con una migración nueva. No editar ni renumerar las aplicadas. |
| La app nueva falla después del deploy | **Instant rollback** en Vercel al deployment `dpl_7dvX18UNvqA4vxL97NTUwF6uxavv` (`d756c11`). Queda el estado ensayado de app vieja con base nueva: funciona todo salvo confirmar y quitar participantes. Después, forward-fix. |
| Problema grave de datos | Restaurar el respaldo en un proyecto aislado (con los pasos extra de la sección 1), comparar y reconciliar. **No** restaurar sobre producción sin decisión explícita: se perderían las escrituras posteriores al corte. Las migraciones no tienen *down*. |

## 5. Pendientes que no bloquean pero conviene decidir

- Activar «Leaked password protection» en Supabase Auth (advisor de seguridad).
- `catalogos/page.tsx` limita a 100 las reuniones de «aplicar plantilla»: paginar o filtrar por fecha futura.
- Cerrar #24 y #25 como reemplazados por #31 después del merge.
