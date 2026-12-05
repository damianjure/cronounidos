# Plan de publicación de `feat/jerarquia-piloto` (05/12/2026)

**No autoriza ejecutar nada.** Cada paso remoto necesita el OK del propietario en el momento.

## Qué se publica

Datos de git de las referencias locales, sin `git fetch`.

- 109 commits sobre `origin/main` (`869e45e`); 18 todavía no están en `origin/feat/jerarquia-piloto`. Más el commit de este plan.
- 341 archivos, +18107 / −4691. `main` es ancestro de la rama: no hay conflictos con lo conocido.
- Sin cambios de dependencias, variables de entorno, `vercel.json` ni Edge Functions.
- 15 migraciones nuevas: 7 ya aplicadas según [STATUS](STATUS.md) y 8 pendientes.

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
1. **Verificar la rama.** `npm run verify -- --e2e-auth`. Último resultado (`c9a27b2`): Vitest 5589, build y E2E en verde; `verify` completo (cobertura y auditoría) no se corrió.
2. **Ensayar el upgrade en local** sobre una base con las migraciones aplicadas en producción: aplicar las 8 como upgrade, sin reset.
3. **Respaldar producción** y guardar las definiciones actuales de las funciones que cambian.
4. **Subir la rama y abrir el PR** contra `main`. Antes de subir, confirmar a qué base apunta el Preview de Vercel (sin verificar).
5. **Ventana:** aplicar las 8 migraciones y, enseguida, fusionar. Vercel despliega `main`. Primero la base: la app nueva necesita datos que la base vieja no devuelve. `apply_migration` registra la fecha del día; corregir cada versión a la del archivo.
6. **Comprobar:** despliegue Ready; entrar como Admin y como Responsable; Inicio, Mi área (marcar «Lista» con una tarea pendiente), Equipo; un ensayo privado no se ve desde afuera. Revisar advisors de Supabase.

La migración 6 puede aplicarse sola y antes: no depende de las otras pendientes (sin ensayar por separado).

## Resultado del paso 0 (05/12/2026, solo lectura)

- Producción tiene 346 migraciones, hasta `20261225090000`; con las 8 pendientes son las 354 del repositorio.
- Los textos que buscan las migraciones 5 a 8 están en las funciones vigentes.
- **El hueco de privacidad existe:** `list_area_prep`, `get_team_block_notes` y `share_repertoire` no controlan `private.rehearsal_ok`.
- **Hoy no se vio ningún dato expuesto por ahí:** de 7 reuniones, ninguna es ensayo de equipo; la única paralela está en borrador, sin publicar, sin tareas ni repertorio. El hueco importa en cuanto se cree un ensayo de equipo.
- No se compararon las definiciones completas de las funciones que las migraciones 1 a 4 reemplazan.

## Vuelta atrás

- **App:** promover en Vercel el despliegue anterior.
- **Base:** no hay migraciones de bajada. Se revierte con una migración nueva que reponga las definiciones guardadas en el paso 3. Los cambios de acceso que ya haya hecho la 4 no se deshacen solos.

## Decisión del propietario

Entrega: un solo PR (recomendado) o una cadena de PRs. La rama supera por mucho las 400 líneas, pero partir 109 commits cuyas pantallas dependen de las migraciones cuesta más de lo que aporta.

## Queda afuera y sin probar

- Celular real y envío de invitaciones (falla en local).
- Falla media de Mi área: un Colaborador de Programa no puede proponer tareas a otros equipos.
- Menores anotadas en [PENDIENTES](PENDIENTES.md).
