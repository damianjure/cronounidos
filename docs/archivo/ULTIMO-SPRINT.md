# Último sprint — chequeo, reparaciones y traspaso a producción

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](../STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](CONSOLIDACION-DOCUMENTAL.md).


**Corte: 29/10/2026 · Proyecto: Crono US / cronounidos · Destinatario: Claude y propietario.**

Este documento reúne el sprint de auditoría y reparación local: qué cambió, qué se probó, qué falta guardar/subir y cómo preparar un release compatible. **No es una constancia de despliegue ni de aceptación integral.** Durante este sprint no se hicieron push, merges en GitHub, deploys, migraciones remotas ni envíos de correo reales.

## 1. Resumen para retomar

| Tema | Situación al corte |
|---|---|
| Fuente local | `/Users/damian/Documents/ChatGPT/Crono Unidos` |
| Repositorio | `https://github.com/damianjure/cronounidos` |
| Rama de trabajo | `codex/audit-hardening` |
| Base de comparación local | `d756c111ff49010beff102d7ac85e4b8b6cfad3e` (`d756c11`) |
| HEAD al empezar este documento | `5e38127` |
| Código | Reparaciones locales implementadas; hay cambios de tests y helpers todavía sin commit. **HEAD solo no contiene todo lo probado.** |
| Base descartable | 106 migraciones aplicadas en el stack local `crono-audit-01a18602` |
| Unitarias/integración | 1128 pruebas / 140 archivos aprobados con cobertura sobre umbrales |
| E2E pública | 94 aprobadas, 18 omitidas por formato/dispositivo, 0 fallos, 0 flaky |
| E2E autenticada | Primera completa: 62 aprobadas, 1 omitida, 3 fallos de pasos obsoletos. Corregidos; repetición focalizada: 6/6 aprobadas. **Falta corrida completa final única.** |
| `/crono` | Hubo verificaciones dirigidas anteriores; **suite prefijada completa de este corte aún pendiente** |
| Android físico | Instalación, offline, reconexión y salida sin volver a mostrar programa aprobados en el recorrido descrito abajo |
| Revisión independiente | Dos P2 adicionales corregidos y re-revisados; ajustes posteriores de tests aprobados estáticamente |
| Respaldo | Restauración lógica local comprobada; no es respaldo actual de Production ni recuperación externa completa |
| Production | No consultada/actualizada en este cierre. Verificar SHA, variables, migraciones y estado reales antes de actuar. |

### Orden de trabajo recomendado a Claude

1. Leer este documento y `AGENTS.md`, luego `docs/STATUS.md`, `docs/PRD.md`, `docs/DECISIONS.md` y las referencias operativas. STATUS es el índice de estado vigente; los cierres antiguos son historia.
2. Preservar cambios sin commit y worktrees; revisar remoto/PRs actuales sin asumir que las referencias locales siguen vigentes.
3. Completar los pendientes locales del apartado 7, guardar los cambios por unidades y verificar **la misma SHA** que se propondrá publicar.
4. Preparar respaldo real recuperable, reconciliar migraciones y acordar ventana/orden de release. Solo entonces preparar Preview y Production conforme al apartado 8.
5. Registrar los resultados reales y cualquier limitación. No convertir una prueba parcial en «todo aprobado».

## 2. Qué hicimos en este sprint

### 2.1 Auditoría e integración segura

- Se partió de un informe técnico y se contrastaron código, SQL, documentación, ramas y trabajo paralelo. Las observaciones pertenecían a snapshots distintos: no reutilizar automáticamente sus números de hallazgo como si todos identificaran el mismo problema.
- Se trabajó por prioridad de seguridad/integridad, después aislamiento offline y regresión operativa.
- Se integró **solo localmente** el QA `c219c7a`, mediante merge `5ec7226`, preservando el trabajo de áreas y música relacionado con #24/#25. No se fusionaron esos PRs en GitHub durante este sprint.
- Los embeds ambiguos de PostgREST se fijaron con relaciones explícitas; posteriormente se probaron por HTTP real. No se considera que PGlite solo pruebe el comportamiento completo de PostgREST.
- Se reconciliaron referencias documentales para distinguir pausa histórica, implementación retomada, pruebas locales y Production. No se reescribió la historia para aparentar despliegues.

### 2.2 Reparaciones de aplicación y base

| Superficie | Reparación y comportamiento esperado |
|---|---|
| Privacidad de partes | Lectura directa de `block_parts` revocada a roles API. Editor/vivo conservan lectura por RPC filtrada; notas privadas no se exponen mediante un SELECT de tabla. |
| Participantes | Historial privado de altas/respuestas/bajas; baseline sin inventar pasado; versión esperada y lock de reunión. No cambiar participantes en reuniones cerradas ni sobrescribir una respuesta con pantalla vieja. |
| Disponibilidad y cruces | Participantes individuales y responsables de partes incluidos en slots/ocupación. Indisponibilidad y excepciones motivadas reutilizan controles existentes. No expandir grupos a personas desconocidas. |
| Repertorio | Versión por lista y compare-and-swap bajo lock. Guardar una pantalla vieja no reemplaza silenciosamente la lista ganadora. Firma anterior sin versión deja de ser API pública. |
| Material preparado | Huella de canciones/letras/notas y enlaces visuales; Preparado exige la huella que se revisó. Cambios relevantes invalidan preparación. Notas privadas musicales no entran en esa huella pública. |
| Feedback | Participantes individuales vigentes y personas responsables de partes entran en la captura del vivo. Altas/reconfirmaciones durante ejecución también; una baja posterior no borra la captura histórica. Rechazados no se incluyen. |
| Avisos | Errores al marcar leído se informan. Si la respuesta principal ya se guardó, se muestra éxito parcial sin repetirla. Logs sin payload privado. |
| Salida/offline | Borrar IndexedDB devuelve confirmación real; bloqueo/error deja de simular limpieza exitosa y permite reintentar. |
| Lector offline | Snapshot, cookie de consistencia y grant local deben coincidir en usuario/sincronización/generación. Logout/cambio de sesión revoca; respuesta tardía no rehabilita copia anterior. Revalidación entre pestañas y al volver a la página. |
| Concurrencia offline | Web Lock por origen/alcance engloba fetch, Set-Cookie, grant e IndexedDB. Identidad capturada dentro del lock y eventos locales coalescidos. Sin Web Locks se deshabilita copia privada: limitación deliberada, no fallback inseguro. |
| Material cerrado | `remove_block_link` bloquea primero reunión, relee enlace bajo lock y rechaza `finished`/`cancelled`; mantiene autorización de área. |

**Decisión explícita del propietario — A27:** Música/Multimedia, niveles Colabora y Solo ve, pueden leer repertorio/material de **todas las reuniones del área**, sin exigir una tarea particular en cada reunión. No amplía escritura, otras organizaciones ni notas privadas; Responsable/Admin conservan sus alcances.

El QA integrado preserva además: letras editables solo por escritores de Música, reset solo ante cambio real del repertorio, reset retenido hasta revisión del responsable y prohibición de cerrar tareas de área sin responsable designado.

### 2.3 Limpieza conservadora

- Se eliminó únicamente la constante SQL `move` sin referencias de `scripts/check-team-function-update-concurrency.mjs`: era código colgado, **no una funcionalidad pendiente**.
- El otro runner conserva su prueba real de mover un rol; ambos runners pasaron cuatro carreras en PostgreSQL real.
- TypeScript estricto con `--noUnusedLocals --noUnusedParameters` y lint pasaron. Esto no prueba que todo export sea alcanzable.
- Se conservaron 11 componentes base shadcn y `src/lib/domain.ts` candidatos a consolidación: no se borran sus tests ni scaffolding por una búsqueda textual.
- Se conservaron ramas, worktrees y archivos locales ajenos. No se hizo prune/reset general, borrado de volúmenes ni cambio de autostart.

## 3. Qué está versionado y qué hay que subir

### 3.1 Commits importantes de esta tanda

No hacer cherry-pick ciego de esta tabla: **la rama completa contiene también las dependencias de áreas/música y QA**. Usar el grafo y el diff contra la base real del PR.

| Commit | Unidad |
|---|---|
| `5ec7226` | Integración local del QA de áreas/música |
| `de5324e` | Partes accesibles solo mediante RPC filtradas |
| `25c9167` | Integridad, versiones e historial de participantes |
| `a3a48a2` | Participantes/partes en disponibilidad y conflictos |
| `b593218` | Versión de edición del repertorio |
| `e18bc95` | Huella del material realmente revisado |
| `b870cfb` | Captura de participantes para feedback |
| `be7b0f4` | Regresión del acceso de área aprobado por propietario |
| `2865e4e` | Avisos: errores parciales sin repetir respuesta |
| `f6971b9` | Limpieza offline bloqueada/fallida visible |
| `ef24654` | Vinculación de copia offline a sesión/generación |
| `238ad70` | Navegador offline y actualización/API reales |
| `3463c26` | Constante huérfana y aclaraciones históricas |
| `be0e7d7`, `9b88365` | Harness local seguro y regresión funcional real |
| `3789908` | Conservar stack activo por pedido del propietario |
| `bb12d4b` | Serialización offline entre pestañas |
| `5e38127` | Rechazar borrado de material después del cierre |

### 3.2 Cambios todavía sin commit al corte

Revisar `git status --short` antes de guardar; no usar `git add .` sin inspección.

- `scripts/lib/local-cdp.mjs`, `scripts/lib/local-cdp.d.mts`, `tests/local-cdp.test.mjs`: endpoint CDP opcional con validación de loopback.
- `tests/helpers/local-browser.ts`: fixture que usa CDP cuando se pide explícitamente; sin variable, mantiene el lanzamiento habitual de Playwright.
- Imports del fixture en `tests/e2e/`, `tests/e2e-auth/`, `tests/e2e-basepath/` y el helper `required-fields.ts`. **Incluir helper e imports juntos**; de lo contrario se rompe el runner.
- `tests/e2e-auth/live-control.spec.ts`: botón actual exacto «Soltar el control», distinto de cesión dirigida «Ceder a».
- `tests/e2e-auth/live-stage.spec.ts`: abre el acordeón móvil y verifica estado antes de exigir visible la fila. No se eliminaron aserciones.
- `docs/STATUS.md`, `docs/archivo/CIERRE-CINCO-PASOS-LOCAL-2026-10-29.md`, este documento y sus enlaces de índice.

**Subir:** código/migraciones/tests/docs de las unidades revisadas y sus dependencias; dejar PR/CI y SHA final identificados. Por ahora no se subió nada de esta tanda desde esta sesión.

**No subir:** `.clauderules`, `.impeccable/`, `.claude/worktrees/`, archivos de entorno, claves, tokens, bases/dumps, datos Auth, credenciales ficticias reutilizables, perfil Chrome, herramientas ADB, builds, capturas/reportes privados ni temporales. No copiar la base local sobre Production. No borrar esos archivos como parte de preparar el commit.

Worktree de QA preservado: `.claude/worktrees/plan-proximos-pasos-bb4b5e`, rama `claude/qa-fixes-24-25-9bb3da`, commit `c219c7a`. Existen otros worktrees y una rama de carga; inventariar con `git worktree list`, no inferir que deban eliminarse.

## 4. Migraciones y contratos de release

### 4.1 Inventario incremental de esta rama frente a `d756c11`

Son **23 archivos nuevos**, no una afirmación de que exactamente23 falten hoy en remoto. Las fechas30/31 están deliberadamente después de la serie anterior aunque el sprint se realizó el29; no renumerar una vez aplicadas sin reconciliar historial.

```text
20261030100000_area_task_notice_kinds.sql
20261030100100_area_preparation.sql
20261030100200_block_indications.sql
20261030100300_area_team_members.sql
20261030100400_area_blocks.sql
20261030110000_music_library.sql
20261030110050_music_notice_kinds.sql
20261030110100_shared_repertoire.sql
20261030110200_multimedia_material.sql
20261030110300_minimal_requests.sql
20261030110400_block_links.sql
20261030110500_music_change_resets_area.sql
20261030120000_area_reset_notice_kind.sql
20261030120100_area_reset_sticks.sql
20261030120200_songs_lyrics_music_writers.sql
20261030120300_task_close_needs_responsible.sql
20261031100000_block_parts_rpc_only.sql
20261031100100_participant_integrity.sql
20261031100200_participant_availability.sql
20261031100300_repertoire_version.sql
20261031100400_material_content_version.sql
20261031100500_program_feedback_capture.sql
20261031100600_closed_material_link_guard.sql
```

Todas están en `supabase/migrations/`. Ordenar por versión del archivo y comparar con el ledger real; no ejecutar simplemente una lista pegada.

### 4.2 Incompatibilidades que impiden un rollback ingenuo

| RPC | Contrato actual que debe consumir la app |
|---|---|
| `confirm_participant` | 4 argumentos; incluye versión esperada |
| `remove_block_participant` | 2 argumentos; incluye versión esperada |
| `save_repertoire` | 4 argumentos; incluye versión de lista |
| `mark_material_prepared` | 3 argumentos; incluye huella del contenido mostrado |

Las firmas públicas antiguas sin control desaparecen o quedan privadas. No ampliar grants ni restaurar bypasses para hacer funcionar una UI vieja. Consultar los SQL y actions actuales para los nombres exactos de parámetros; un `PGRST202` por firma incorrecta no prueba autorización.

**Estrategia requerida:** preparar código y base como una unidad, con una ventana que impida escrituras de clientes viejos durante el cambio. Comprobar mantenimiento/corte real antes de usarlo: no se implementó un mecanismo nuevo de mantenimiento en este sprint. Registrar qué hacer con pestañas/PWA antiguas y probar reingreso/actualización. Volver a un deployment previo solo es válido si es compatible con las nuevas RPC; si no, corregir hacia adelante o restaurar de forma coordinada y reconciliar escrituras posteriores.

## 5. Qué se verificó realmente en local

### 5.1 Base, permisos, concurrencia y scheduler

- Stack separado con PostgreSQL17, Auth, PostgREST, Storage y Realtime locales. Creación con83 migraciones; datos ficticios previos; upgrade a105 sin reset. Personas/participación conservadas y baseline único en ese fixture. Después, backup/restauración y aplicación local de106.
- HTTP real: login/embed sin `PGRST201`, SELECT privado denegado incluso a Admin, RPC autorizada filtrada, versiones/historial, pantalla vieja rechazada y ganador conservado en repertorio/material.
- Fixture funcional `51ce1db9`: 11 cuentas, dos organizaciones y anon. Editor; niveles de Música/Multimedia sin tareas por reunión; no escalada a Admin; inicio/vivo/control/partes/cierre; borrador separado del plan; feedback privado e idempotente.
- `pg_cron` despachó con `succeeded`: antes de+10min no había solicitudes; se envejeció **solo el cierre ficticio** a+11min, no el reloj del sistema. Repetición sin duplicados. No equivale a esperar diez minutos reales en Production.
- Roles de navegador no reclaman email; claim/lease/ACK del worker comprobados con resultado de proveedor ficticio. Sin email real ni prueba de bandeja.
- Los runners `scripts/check-team-function-concurrency.mjs` y `scripts/check-team-function-update-concurrency.mjs` pasaron cuatro carreras con conexiones reales.
- `tests/real-local/functional.mjs` exige proyecto `crono-audit-*`, loopback y cola vacía. **No repetir sobre el stack conservado con trabajos pendientes** ni borrarlos para pasar el guard. Preparar otro entorno dedicado, sin afectar los puertos ocupados.

### 5.2 Suite y navegador

| Capa | Resultado y límite |
|---|---|
| Global Vitest | 1128/1128, 140 archivos; no es todo runtime real |
| Cobertura V8 | Sentencias88,09%; ramas82,50%; funciones84,43%; líneas88,79%; umbrales no reducidos |
| Lint/tipos | 0 errores/0 warnings; TypeScript estricto/noUnused aprobado antes del último ajuste de tests. Repetir en SHA final. |
| Build | Variante conectada y sin backend compiladas en copia aislada; no demuestra variables/compilación de Vercel |
| Lector offline dirigido | 36 controles anteriores:9 escenarios × raíz/prefijo × desktop/móvil emulado, cookies/IDB/SW reales; identidad fixture |
| E2E pública | 94 aprobadas/18 omitidas/0 fallos/0 flaky; demo y variante sin backend según cada test |
| Auth completa inicial | 62 aprobadas/1 omitida/3 fallos; incluyó Storage privado, permisos, feedback/scheduler y dos clientes de vivo |
| Auth focalizada corregida | 6/6 aprobadas/0 omisiones/0 flaky: control y escenario en ambos tamaños. No sumar como una corrida completa final. |
| Revisión | Revisor independiente detectó carrera offline y material cerrado; fixes y cambios de tests aprobados. No revisó toda la operación de Production. |

El host no podía lanzar Chrome desde Playwright. Se usó un Chrome **aislado abierto por el propietario**, CDP9224 y contextos nuevos por test. Helper opt-in `PLAYWRIGHT_CDP_URL=http://127.0.0.1:9224`; solo HTTP 127.0.0.1 con puerto explícito, sin credenciales/ruta/query/hash. No conectar perfiles personales ni abrir CDP a la red. En CI habitual no hace falta esa variable.

### 5.3 Android físico

Samsung SM_S911B, Chrome, PWA instalada. Sin publicar en internet: acceso localhost por USB (`adb reverse` a3158 y54321). **Modo avión solo no corta el acceso si el USB sigue conectado**; para offline real se desconectó el cable.

1. Login ficticio real aprobado; contexto seguro, Web Locks y SW activo comprobados.
2. Propietario instaló y abrió desde ícono.
3. Sin red ni USB, cerró/reabrió: captura muestra sincronización29/10,17:22, reunión ficticia01/11 y actividad10:00/20min. «No tenés asignaciones guardadas» era solo el apartado personal, no ausencia del programa.
4. Al reconectar, «Volver a intentar» regresó a Inicio.
5. Cerró sesión y reabrió offline: ya no apareció el programa. Pantalla negra con «Sin conexión» después del logout es compatible con haber borrado la caché/copia; no se presentó como fallo de aislamiento.

No se probó una segunda cuenta física, iPhone, distribución real por HTTPS ni carga de muchos dispositivos en la Wi-Fi del lugar. El piloto de dos clientes automatizados no reemplaza esa aceptación.

### 5.4 Respaldo restaurado

Dump17 custom del esquema105, 1.188.684bytes, restaurado realmente en base **nueva** `crono_restore_01a18602` del mismo cluster. Conteos117 tablas, políticas RLS, funciones/firmas/owners y permisos efectivos coincidentes. ACL normalizadas como conjuntos y defaults; no se ignoraron diferencias.

Incluye esquemas public/private/auth/storage/extensions/supabase_migrations. **Excluye** roles globales, ejecución/configuración cron/net/Vault, bytes externos Storage y PITR. No se hicieron hashes fila por fila ni se levantó Auth/PostgREST sobre la base restaurada. El mismo cluster aportó los roles.

Primer restore con `postgres` rechazó conservar owner `supabase_admin`; transacción abortó. Restore en destino verificado vacío con administrador local completó. La fuente no se sobreescribió ni se resetearon servicios. No copiar esta elevación o receta a Supabase administrado sin verificar permisos/procedimiento.

Esto prueba una recuperación lógica **local de fixtures**, no que los datos actuales de Production tengan un respaldo recuperable y externo.

## 6. Entorno y evidencia para quien sigue

Rutas efímeras: verificar existencia antes de usarlas. Pueden desaparecer y no forman parte del repositorio; no se debe bloquear la reproducción por depender de ellas.

| Recurso | Ubicación / observación |
|---|---|
| Stack local conservado | `/var/folders/7n/lgd9p30j0sv6ygpwlmtqryhm0000gn/T/crono-audit-stack-01a18602-fs50rugp` |
| API / PostgreSQL | `127.0.0.1:54321` / `127.0.0.1:54322` |
| Docker | `DOCKER_HOST=unix:///Users/damian/.colima/default/docker.sock` |
| Copia aislada de build | `/var/folders/7n/lgd9p30j0sv6ygpwlmtqryhm0000gn/T/crono-five-step-local-rnus4o14` |
| Cobertura final | `/private/tmp/crono-five-step-coverage-01a18602` |
| Reporte E2E pública | `/private/tmp/crono-public-report-01a18602/index.html` |
| Auth inicial y trazas rojas | `/private/tmp/crono-auth-report-01a18602/index.html`, `/private/tmp/crono-auth-results-01a18602/` |
| Repetición6/6 | `/private/tmp/crono-live-fix-report-01a18602/index.html` |
| Dump/manifiesto | `/private/tmp/crono-backup-01a18602/application.pgdump`, `verification.json` |
| SHA256 del dump | `c89e7b0ab79f7bc1c67799cadfd2e9b499b64f1b173a08bc83b387092a3d5952` |
| Ayudas temporales | `/private/tmp/crono-auth-suite-retained-01a18602.mjs`, `/private/tmp/crono-restore-rehearsal-01a18602.mjs` |

El dump incluye Auth: **no subir a Git**. El directorio era0700 y el dump0600. `/tmp` no es custodia durable. Los reports/traces pueden contener datos de sesión/fixture: tratarlos como privados y no publicarlos automáticamente.

CLI local probado2.121.0; PostgreSQL17; Node24. El CI fijaba Supabase2.101.0: verificar compatibilidad, no atribuirle automáticamente el bloqueo del host. `pg_dump`16 local no sirve para fuente17. Algunas ejecuciones nativas dieron EPERM; pedir permiso/reintentar acotadamente, no forzar locks ni modificar permisos del sistema. Un proceso Vitest quedó bloqueado dentro del sandbox; la corrida aprobada usó directorio de cobertura separado sin borrar su lock.

**Recursos:** el propietario pidió dejar encendido el stack de auditoría. No detenerlo por inferencia ni ejecutar `stop --all`, `--no-backup`, reset/prune o borrado de volúmenes. Consultar puertos/procesos actuales antes de iniciar otro servidor. No volver a iniciar Colima sin consultar. Al terminar el piloto se puede pedir deshabilitar depuración USB y retirar únicamente forwards/perfil de prueba identificados, sin tocar datos del teléfono.

## 7. Pendientes locales para terminar el sprint

### Obligatorios antes del release candidato

> Actualizado 29/10 en SHA `a60d971`: ver [cierre de pendientes locales](CIERRE-PENDIENTES-LOCALES-2026-10-29.md). Revisión final independiente hecha y hallazgos corregidos; sigue abierto el CI remoto (requiere push).

- [x] **Arreglar el teardown E2E:** `tests/e2e-auth/cleanup.ts` tiene lista antigua y usa `session_replication_role=replica`; no cubre todas las tablas nuevas. Inventariar FK/historial/usuarios/blobs/colas y limpiar solo el fixture identificado, en orden/estrategia verificados. Probar dos ejecuciones seguidas, ausencia de huérfanos y preservación de otra organización. No convertir una limpieza incompleta en éxito.
- [x] **Cerrar reproducción estándar:** las pruebas de esta tanda omitieron ese teardown mediante configs temporales y conservaron fixtures. `scripts/run-auth-e2e-local.mjs` busca el stack del cwd; no detecta automáticamente el audit stack. Preparar un stack propio o añadir soporte explícito y validado; nunca quitar guards loopback/proyecto para que arranque.
- [x] **Corrida autenticada completa final** con los pasos corregidos, conservando evidencia y distinguiendo omisiones. La pasada6/6 no sustituye los66 casos.
- [x] **Suite `/crono` completa**, con el mismo código y configuración de prefijo: redirects, enlaces/assets, manifest/scope/SW, cookies, callbacks, publicación/Storage/descargas y aislamiento offline. No duplicar `/crono` en Next Link/router.
- [x] Repetir lint, typecheck, cobertura, build y revisión sobre **SHA candidata final**; no ejecutar suites simultáneas que compitan por cuentas, claves, puertos o carpetas de coverage.
- [ ] Revisar dependencias (local: `npm audit` 0 vulnerabilidades; falta CI remoto) (`npm audit --omit=dev` y deuda dev) y CI de esa misma SHA. No se certificó auditoría de vulnerabilidades actual ni estado remoto de CI en este cierre. No hacer downgrades/updates masivos para silenciar avisos sin evaluar compatibilidad.
- [x] Versionar helper CDP/imports/ajustes de tests y documentación por unidades revisables; revisión final independiente y `git diff --check`. No incluir archivos ajenos.
- [x] Guardar un reporte final con comandos/entorno/resultados/omisiones/limitaciones. Preservar trazas originales de los fallos corregidos.

### Complementarios / aceptación ampliada

El informe inicial tenía observaciones de alcance mayor (validación de respuestas secundarias, degradación de Inicio, logging/diagnóstico y deuda de dependencias, entre otras). **Este sprint no declara cerradas todas sus entradas por asociación:** contrastarlas con el código/CI vigentes y clasificar cada restante como corregida, pendiente, reemplazada o no reproducida, sin reutilizar un snapshot viejo como diagnóstico actual.

- [ ] Segunda cuenta en teléfono físico, múltiples dispositivos y Wi-Fi real; medir latencia/recuperación antes de prometer sincronía estricta. iPhone si forma parte del público objetivo.
- [ ] Fortalecer regresión offline con dos timestamps explícitamente distintos y agregar caso `finished` además de `cancelled` para enlaces. Sugerencias no bloqueantes del revisor; no afirmar que ya están hechas.
- [ ] Consolidación opcional de scaffolding/domain, solo con análisis de reemplazo y pruebas; no confundirlo con funcionalidades pendientes.

## 8. Plan técnico para llevarlo a producción

### Gate A — Reconciliar fuente y autorización operativa

- Verificar rama, diff, PRs abiertos/fusionados, SHA actual de `main` y worktrees. Las referencias de este documento son locales al corte, **no inventario GitHub actualizado**.
- No publicar solo HEAD5e38127: faltan cambios sin commit. Integrar dependencias sin duplicar QA ya fusionado remotamente ni sobrescribir trabajo ajeno. Adjuntar PRs y guardar trazabilidad de SHA/CI/deployment.
- Confirmar con propietario destino y ventana de corte antes de acciones remotas que cambien datos/tráfico/correos. Este documento prepara el traspaso; no reciclar automáticamente permisos históricos del release19/10.
- Destino documentado históricamente: Vercel + `https://unidos.digital/crono`, Supabase exclusivo `ivmhgizuofxdvvvzdxnl`. **Verificar ambos en vivo y con cuenta correcta**; no modificar caja-chica/docu-media-us. No crear un reemplazo del producto sin necesidad.

### Gate B — Configuración y recuperación reales

- Inventariar SHA/deployment actual, migraciones/definiciones/ACL reales, RLS, Realtime, jobs, Auth/SMTP, Storage y variables por entorno. Registrar nombres/estado, nunca secretos.
- Respaldar datos actuales y configuración con herramienta compatible; cifrar/custodiar fuera de `/tmp` y de Git, con copia externa verificable. Incluir bytes Storage por mecanismo propio si existen. El respaldo del19/10 descrito en `RECUPERACION.md` es histórico, no actual.
- Restaurar en destino aislado, sin tráfico/email/jobs activos; verificar conteos/integridad FK, owners/ACL/RLS, contratos, lectura/autenticación y archivos. Resolver roles/extensiones/Vault conforme al entorno administrado; no restaurar ciphertext de Vault a ciegas.
- Definir RPO/RTO, responsables, rollback/forward-fix y reconciliación de escrituras. No prometer recuperación total porque pasó el ensayo local.

### Gate C — Variables y servicios

| Nombre / área | Acción requerida |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto aprobado; valor público correcto para cada entorno |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable; jamás service_role/secret |
| `SUPABASE_SECRET_KEY` | Solo servidor; necesaria en altas/invitaciones/operaciones administrativas |
| `NEXT_PUBLIC_BASE_PATH` | `/crono` en destino prefijado; se fija al compilar |
| `APP_URL` | Canónica HTTPS completa con `/crono`, sin query/fragmento/credenciales |
| `FEEDBACK_EMAIL_ENABLED` | Verificar estado real; no habilitar ni apagar canal productivo sin coordinación |
| `FEEDBACK_FROM_EMAIL`, `BREVO_API_KEY` | Remitente/proveedor y custodia seguros; no copiarlos al cliente |
| `FEEDBACK_WORKER_SECRET` | Secreto servidor/worker, separado por entorno; nunca imprimirlo |
| Vault / cron | Endpoint canónico `/crono/api/internal/feedback-email`, secreto coherente, jobs correctos y leases/idempotencia |
| Auth | Site URL, redirects/callbacks/recuperación, aprobación, SMTP y templates con prefijo |
| `GOOGLE_AUTH_ENABLED` | Mantener fuera del alcance nuevo; no activar Google OAuth por inferencia |
| Realtime / Storage | Publicación/canales/permisos y bucket privado; signed URLs/bytes y denegación sin sesión |

Los nombres se verificaron en código, **no sus valores/configuración remotos actuales**. Conservar secretos existentes válidos y no rotar/cambiar DNS por comodidad. No publicar claves en chat, logs, Git o `NEXT_PUBLIC_*`. Variables de email no prueban entrega real.

### Gate D — Ensayar y desplegar app/SQL coordinadamente

1. Con gates locales completos, preparar Preview/build candidato con la configuración real de prefijo y sin envío accidental de emails. No relajar Deployment Protection para probarlo.
2. Comparar ledger remoto con los archivos completos y revisar dry-run. Debe mostrar solo migraciones entendidas. Si falta historia, investigar; **no ejecutar migration repair/reverted para silenciar el error** ni usar reset remoto.
3. Ensayar actualización desde la versión real actual, con datos representativos ficticios, contratos nuevos, datos/historial conservados y permisos negativos. Un create-from-empty no sustituye upgrade.
4. Evitar corte accidental: un push/merge de `main` puede desplegar automáticamente en Vercel. Preparar coordinación de tráfico/escrituras **antes** de publicar código o SQL incompatibles, no después.
5. Durante la ventana acordada, aplicar únicamente migraciones pendientes revisadas y desplegar/promover el artefacto compatible. Verificar ledger, funciones/grants y recarga de esquema API. No cargar seeds, fixtures ni dump local en Production.
6. Confirmar Vercel Ready **y** SHA correcta, variables compiladas correctas, dominio/HTTPS y rutas canónicas. No basta con que una página responda200.

### Gate E — Smoke, aceptación y operación

- Público: solo reuniones publicadas y proyección mínima; sin notas privadas, borradores, contactos ni feedback.
- Auth/roles: Admin, Producción, áreas por nivel, participante, pendiente, otra organización y anon; denegaciones por guard real, no por firma errónea.
- Integridad: CAS de participantes/repertorio/material, historial, indisponibilidad y excepciones, closed guard, separación borrador/publicado.
- UI: alta/directorio/Storage privado, editor desktop/táctil/teclado y rollback, confirmaciones, avisos parciales.
- Vivo: dos clientes, controlador/cesión/recuperación, notas autorizadas, plan congelado, reconexión, avance/partes/cierre y tiempos reales.
- Feedback: solicitudes después de+10min reales, idempotencia, privacidad Admin, outbox/leases/ACK. Email real solo a destinatario controlado y autorizado; verificar recepción, no solo aceptación del proveedor.
- PWA por HTTPS `/crono`: instalación, actualización desde una versión vieja, offline, reconexión, logout y segunda cuenta; no extrapolar la prueba USB raíz.
- Monitorizar errores Auth/API/Storage, Realtime, latencia, ejecuciones cron, cola/reintentos y logs sin datos privados. Identificar responsable y criterios de abortar/revertir.
- Registrar deployment/SHA/migraciones/backup/pruebas y pendientes en STATUS. Publicar informe final al propietario; no declarar listo mientras un gate crítico siga abierto.

## 9. Comandos de partida y advertencias

Comandos de inspección/pruebas, **no un script de deploy**. Usar Node24, dependencias del lockfile y herramientas verificadas; no leer/cargar secretos para una prueba que no los requiere.

```sh
git status --short
git branch --show-current
git worktree list
git log --oneline d756c11..HEAD
git diff --stat d756c11
git diff --check

# Secuencialmente, en un checkout/copia de prueba preparado:
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npm run test:e2e

# Solo después de preparar su stack dedicado y reparar el teardown:
npm run test:e2e:auth:local
npm run test:e2e:subpath:local
```

`npm ci` antes de reproducir en checkout nuevo con lockfile; no es necesario reinstalar encima del entorno activo por inferencia. Para CDP, variable opt-in solo con Chrome de prueba aislado autorizado y endpoint loopback. Las suites autenticadas escriben fixtures; **no son pruebas para apuntar al remoto**. Las carpetas de build/test compartidas y la cuenta E2E con contraseña regenerada impiden correr suites simultáneamente sobre el mismo fixture.

## 10. Fuentes internas y lectura complementaria

- `docs/STATUS.md`: estado por capa; las entradas históricas no son evidencia de estado remoto actual.
- `docs/archivo/CIERRE-CINCO-PASOS-LOCAL-2026-10-29.md`: detalle de esta última verificación, respaldo y límites.
- `docs/archivo/VALIDACION-LOCAL-AUDITORIA-2026-10-29.md`: upgrade83→105, PostgREST y36 controles de lector.
- `docs/archivo/CIERRE-LIMPIEZA-REGRESION-2026-10-29.md`: clasificación del código y fixture funcional.
- `docs/archivo/PRODUCTION-RELEASE.md`, `docs/RECUPERACION.md`, `docs/archivo/PRODUCCION-CHECKLIST.md`: historial y procedimientos operativos; números/deployments/autorizaciones viejos requieren verificar vigencia.
- `docs/EMAIL.md`, `docs/DOMINIO-UNIDOS-DIGITAL.md`, `docs/producto/PILOTO-FISICO-2026-10-28.md`: configuración, prefijo y aceptación ampliada.
- `docs/PRD.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`, `docs/ROADMAP-V2.md`: alcance y decisiones. No sumar roadmap futuro a este release.

**Instrucción final para Claude:** continuar desde el estado real, no desde una suposición de «todo listo». Completar primero los pendientes locales, preservar trabajo ajeno y evidencia, preparar recuperación/compatibilidad, y ejecutar el release solo con destino y ventana confirmados. Al cerrar, entregar qué quedó realmente publicado, probado y pendiente, sin secretos.
