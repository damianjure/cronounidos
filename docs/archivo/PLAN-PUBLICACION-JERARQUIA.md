# Plan de publicación de `feat/jerarquia-piloto` (05/12/2026)

> **Estado (08/12/2026): ejecutado.** El PR #314 se fusionó el 05/12/2026 y [STATUS.md](../STATUS.md) registra, el 07/12/2026, que el Supabase real tiene las 356 migraciones del repositorio de ese día: las 8 que faltaban quedaron aplicadas. El documento queda como registro del plan.

**No autoriza ejecutar nada.** Cada paso remoto necesita el OK del propietario en el momento.

## Qué se publica

Datos de git de las referencias locales, sin `git fetch`.

- 109 commits sobre `origin/main` (`869e45e`); 18 todavía no están en `origin/feat/jerarquia-piloto`. Más el commit de este plan.
- 341 archivos, +18107 / −4691. `main` es ancestro de la rama: no hay conflictos con lo conocido.
- Sin cambios de dependencias, variables de entorno, `vercel.json` ni Edge Functions.
- 15 migraciones nuevas: 7 ya aplicadas según [STATUS](../STATUS.md) y 8 que estaban pendientes el 05/12/2026 (ya aplicadas; ver el estado arriba).

## Migraciones pendientes, en este orden

| # | Migración | Qué cambia | Con la app publicada hoy |
|---|---|---|---|
| 1 | `20261226090000_request_mine` | `list_requests` dice cuáles mandó quien lee | Sin efecto visible |
| 2 | `20261226100000_request_alone` | Dice si no hay nadie más en ese equipo | Sin efecto visible |
| 3 | `20261227090000_responsible_stays_member` | Quitar un Responsable lo deja como Integrante | Cambia el resultado; el texto viejo puede no coincidir |
| 4 | `20261228090000_team_list_and_access_together` | Lista del equipo y acceso van juntos | Cambia quién queda con acceso |
| 5 | `20261229090000_task_offers_and_close_match` | No se propone una tarea a quien no tiene cuenta | Rechaza con error genérico |
| 6 | `20261229100000_restore_rehearsal_gates` | Repone la privacidad de ensayos | Solo restringe |
| 7 | `20261229110000_ready_needs_required_done` | «Lista» exige las tareas necesarias hechas | Rechaza con error genérico |
| 8 | `20261229120000_state_follows_released_and_copied_tasks` | El estado se recalcula al soltar o copiar tareas | Sin efecto visible |

Ninguna borra tablas ni columnas. Las 5 a 8 parchean la definición vigente de cada función y se detienen con error si no encuentran el texto esperado.

La compatibilidad de la columna derecha sale de leer las migraciones; no se ensayó la app publicada contra la base nueva.

## Pasos

0. ~~**Relevar producción (solo lectura).**~~ Hecho el 05/12/2026, ver abajo.
1. ~~**Verificar la rama.**~~ Hecho el 05/12/2026, ver abajo.
2. ~~**Ensayar el upgrade en local.**~~ Hecho en memoria el 05/12/2026, ver abajo.
3. ~~**Respaldar producción.**~~ Hecho el 05/12/2026, ver abajo.
4. ~~**Subir la rama y abrir el PR.**~~ Hecho el 05/12/2026: [damianjure/cronounidos#314](https://github.com/damianjure/cronounidos/pull/314). **El Preview de Vercel usa la base de producción** (`NEXT_PUBLIC_SUPABASE_URL` de Preview, visto en `vercel env ls`); no operar en él antes de aplicar las migraciones.
5. **Ventana:** aplicar las 8 migraciones y, enseguida, fusionar. Vercel despliega `main`. Primero la base: la app nueva necesita datos que la base vieja no devuelve. `apply_migration` registra la fecha del día; corregir cada versión a la del archivo.
6. **Comprobar:** despliegue Ready; entrar como Admin y como Responsable; Inicio, Mi área (marcar «Lista» con una tarea pendiente), Equipo; un ensayo privado no se ve desde afuera. Revisar advisors de Supabase.

La migración 6 puede aplicarse sola y antes: no depende de las otras pendientes (sin ensayar por separado).

## Resultado del paso 0 (05/12/2026, solo lectura)

- Producción tiene 346 migraciones, hasta `20261225090000`; con las 8 pendientes son las 354 del repositorio.
- Los textos que buscan las migraciones 5 a 8 están en las funciones vigentes.
- **El hueco de privacidad existe:** `list_area_prep`, `get_team_block_notes` y `share_repertoire` no controlan `private.rehearsal_ok`.
- **Hoy no se vio ningún dato expuesto por ahí:** de 7 reuniones, ninguna es ensayo de equipo; la única paralela está en borrador, sin publicar, sin tareas ni repertorio. El hueco importa en cuanto se cree un ensayo de equipo.
- No se compararon las definiciones completas de las funciones que las migraciones 1 a 4 reemplazan.

## Resultado de los pasos 1 y 2 (05/12/2026, local)

- `npm run verify -- --e2e-auth` sobre `775d7f4`: lint, tipos, formato, 5589 pruebas con cobertura (13 saltadas), build, auditoría sin vulnerabilidades y 177 E2E autenticados (21 saltados). El comando sale con error solo porque `docs/auditoria-pantallas/evidencia/` está sin commitear. Los E2E sin sesión no se corrieron.
- Upgrade en PGlite desde las 346 migraciones de producción, con datos ficticios: las 8 aplican, y las filas de las 137 tablas de `public` y `private` quedan idénticas.
- La migración 6 aplicada sola y antes deja las 622 funciones iguales (definición y permisos) que el orden normal.
- Límite: PGlite no es Supabase real y los datos son mínimos. La base descartable en Docker no arrancó porque el disco de Docker está lleno (20 de 20 GB).
- Sigue sin ensayarse la app publicada contra la base nueva.

## Resultado del paso 3 (05/12/2026)

- Copia de solo lectura de `public`, `private`, `supabase_migrations`, `auth` y `storage`, más las 12 definiciones vigentes de las funciones que cambian (`functions-before.sql` dentro del archivo).
- Las filas de las 173 tablas (1461) coinciden entre la copia y producción.
- Cifrada en `~/.local/share/crono-us/releases/2026-12-05/crono-us-production-20261205.tar.gz.enc`; descifrado de prueba idéntico. Manifiesto en la misma carpeta.
- Clave: Infisical, Desarrollo IA, `prod`, `/crono-unidos/production`, `RELEASE_BACKUP_KEY_20261205`.
- No incluye archivos de Storage, secretos de Vault, jobs de `pg_cron` ni configuración de Auth. No se probó restaurarla.
- Si la publicación se demora y hay datos nuevos, repetir la copia antes de aplicar las migraciones.

## Vuelta atrás

- **App:** promover en Vercel el despliegue anterior.
- **Base:** no hay migraciones de bajada. Se revierte con una migración nueva que reponga las definiciones guardadas en el paso 3. Los cambios de acceso que ya haya hecho la 4 no se deshacen solos.

## Decisión del propietario

Entrega: un solo PR (recomendado) o una cadena de PRs. La rama supera por mucho las 400 líneas, pero partir 109 commits cuyas pantallas dependen de las migraciones cuesta más de lo que aporta.

## Queda afuera y sin probar

- Celular real y envío de invitaciones (falla en local).
- Falla media de Mi área: un Colaborador de Programa no puede proponer tareas a otros equipos.
- Menores anotadas en [PENDIENTES](../PENDIENTES.md).
