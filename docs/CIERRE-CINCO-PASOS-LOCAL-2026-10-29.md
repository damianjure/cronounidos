# Cierre en cinco pasos — evidencia exclusivamente local

Fecha: 29/10/2026. Rama: `codex/audit-hardening`.

## Resultado actual

**Todavía no es un cierre integral.** Revisión independiente y regresión automática aprobadas dentro de sus alcances; ensayo lógico de restauración aprobado con límites. Piloto físico instalación/offline/reconexión/logout aprobado en un Android; suite autenticada requiere corregir pasos obsoletos y repetir. No hubo push, merge en GitHub, deploy, migración remota ni envío de correos reales.

| Paso | Estado | Evidencia / pendiente |
|---|---|---|
| 1. Revisión independiente | Aprobada sobre el diff inspeccionado | Dos P2 detectados, corregidos y re-revisados; sin nuevos P0/P1/P2. No equivale a garantía de toda la aplicación. |
| 2. Pruebas completas | Parcial | 1128 tests/140 archivos y cobertura aprobados; E2E pública: 94 aprobadas, 18 omitidas por selección de dispositivo, 0 fallos/0 flaky. Auth inicial62/1omitida/3fallos; repetición focalizada6/6. Falta corrida final completa y prefijo. |
| 3. Backup/restauración | Aprobado como ensayo lógico local, no DR de producción | Restauración real en otra base; 117 conteos, políticas, funciones y permisos efectivos coinciden. No es copia externa durable ni prueba de objetos Storage/PITR. |
| 4. Release coordinado | Ensayo local parcial | Código actual compilado y migración106 aplicada solo al stack descartable respaldado; completar recorridos autenticados y piloto. No autoriza publicación. |
| 5. Piloto físico y cierre | Parcial | Usuario confirmó instalar/abrir desde ícono, captura offline real, reconexión a Inicio y ausencia del programa tras logout/reabrir offline. Segundo usuario físico no probado. |

## Correcciones surgidas de la revisión

### Sincronización offline concurrente

Dos sincronizadores del mismo usuario podían competir: cookie de la respuesta B y snapshot/grant A terminaban desalineados. `OfflineSync` ahora toma un Web Lock por origen/alcance antes de capturar identidad; lo conserva durante fetch/Set-Cookie/grant/IndexedDB. Coalesce eventos de una misma instancia y conserva las comprobaciones de usuario, generación y logout.

Si `navigator.locks` no está disponible, revoca la habilitación offline privada: prioriza privacidad y no promete disponibilidad universal. No se ha relajado la coincidencia exacta del lector para hacer pasar la prueba física.

### Material de reunión cerrada

`20261031100600_closed_material_link_guard.sql` bloquea primero la reunión, vuelve a leer el enlace bajo lock y rechaza `finished`/`cancelled`. Conserva autorización por área. Evita invalidar «Preparado» después del cierre.

La migración se creó mediante CLI y se ordenó después de la serie pendiente; no se reescribieron migraciones anteriores. Re-revisión independiente: 27 tests focalizados aprobados. Mejoras no bloqueantes sugeridas: timestamps explícitamente distintos y caso adicional `finished` en la regresión.

## Validación automática

- Suite global: **1128/1128**, **140 archivos**. V8: sentencias 88,09%; ramas 82,50%; funciones 84,43%; líneas 88,79%. Umbrales sin cambios.
- Build de producción de variante conectada y variante sin backend aprobado en copia aislada sin dotenv, secretos ni datos personales.
- E2E pública: **112 casos inventariados, 94 aprobados y 18 omitidos**, 0 fallos, 0 flaky. Omisiones corresponden a casos condicionados a desktop/mobile; no se cuentan como aprobados.
- Evidencias públicas: `/private/tmp/crono-public-report-01a18602/index.html` y `/private/tmp/crono-public-results-01a18602/`.
- CDP es opt-in mediante `PLAYWRIGHT_CDP_URL`, solo HTTP loopback con puerto explícito, sin credenciales/rutas/query/hash. El runner habitual sigue intacto sin esa variable; cada test usa contextos nuevos. Se conecta al perfil aislado abierto por el propietario, no al perfil personal.
- Suite autenticada ejecutada con configuración efímera que conserva su organización ficticia como evidencia. No se ejecuta el teardown heredado: su lista predeterminada no cubre las tablas nuevas y no se debe fingir limpieza íntegra mediante desactivar triggers/FK. Reparar ese teardown antes de reutilizarlo como criterio de higiene.
- Primera autenticada: **62 aprobadas, 1 omitida, 3 fallos**, 66 casos. Dos fallos esperaban el botón antiguo «Ceder el control», hoy «Soltar el control» (distinto de cesión dirigida); el tercero esperaba visible una fila dentro del acordeón móvil cerrado. Pasos actualizados sin quitar aserciones: nombre exacto actual y abrir mediante summary comprobando estado inicial/cambio. Repetición de ambos archivos en ambos tamaños: **6/6 aprobadas, 0 omitidas, 0 flaky**, reporte `/private/tmp/crono-live-fix-report-01a18602/index.html`. Corrida completa final pendiente.

## Respaldo y restauración ejecutados

Fuente: contenedor local `supabase_db_crono-audit-01a18602`, esquema105. Destino nuevo: base `crono_restore_01a18602`, mismo cluster. Sin sobrescribir, resetear o detener la fuente.

- `pg_dump`17 custom, **1.188.684 bytes**; SHA256 `c89e7b0ab79f7bc1c67799cadfd2e9b499b64f1b173a08bc83b387092a3d5952`.
- Archivo: `/private/tmp/crono-backup-01a18602/application.pgdump`, modo0600; directorio0700. Contiene exclusivamente fixtures locales, pero incluye material de Auth: no subirlo a Git ni tratarlo como artefacto público.
- Manifiesto: `/private/tmp/crono-backup-01a18602/verification.json`.
- Incluye `public`, `private`, `auth`, `storage`, `extensions` y `supabase_migrations`. Excluye ejecución/configuración de cron, net y Vault, roles globales y bytes externos de Storage.
- Restauración transaccional real. El primer intento con `postgres` fue rechazado al conservar owner `supabase_admin`; no dejó restauración parcial. Reintento únicamente sobre destino verificado vacío con administrador local completó.
- Comparación: conteos de **117 tablas**; políticas RLS; flags de RLS/owner/ACL efectivos de relaciones; definiciones/firmas/owner/ACL efectivos de funciones. Los ACL se comparan como conjuntos y normalizando `NULL` mediante `acldefault`, no por orden textual.
- **Límites:** no se comparó el hash fila por fila, no se ejecutó Auth/PostgREST contra la base restaurada y se reutilizaron roles del cluster. No prueba pérdida total del cluster, recuperación desde otro equipo, PITR, archivos reales ni backup externo durable. `/tmp` puede desaparecer.

Referencia del procedimiento: [pg_dump17](https://www.postgresql.org/docs/17/app-pgdump.html) y [pg_restore17](https://www.postgresql.org/docs/17/app-pgrestore.html).

## Ensayo de actualización local

El stack conserva las pruebas históricas de83→105. Para106, el dry-run inicialmente rechazó un directorio efímero con archivos históricos faltantes; se copiaron las migraciones versionadas completas, **sin reparar ni falsificar el historial**. El nuevo dry-run mostró únicamente `20261031100600_closed_material_link_guard.sql`; luego se aplicó con `--local --skip-vault`.

La base restaurada conserva el checkpoint105. La fuente local sigue disponible por decisión explícita del propietario; no se borraron volúmenes ni proyectos ajenos.

Los contratos pendientes de versión/huella siguen requiriendo coordinación: `confirm_participant`4, `remove_block_participant`2, `save_repertoire`4 y `mark_material_prepared`3 argumentos. No aplicar a una app antigua. Ante un problema, mantener mantenimiento o corregir hacia adelante; un rollback de UI antigua sin adaptación no es seguro. Este ensayo no autoriza ejecutar nada en remoto.

## Android físico

Dispositivo de prueba SM_S911B. Depuración USB habilitada por el propietario. `adb reverse` conecta3158 y54321 únicamente a servicios loopback locales; no se publicó la app en internet.

Login real desde Chrome Android aprobado con cuenta ficticia; contexto seguro, Web Locks, SW activo y ausencia de overflow confirmados técnicamente. El primer intento manual de login falló; la misma cuenta ingresó programáticamente sin cambiarla, por lo que no se atribuye un bug de autenticación por ese mensaje aislado.

Propietario confirmó instalación y apertura desde ícono. Al activar modo avión, desconectar USB, cerrar/reabrir, inicialmente informó «offline sin programa». La captura posterior aclara el resultado: muestra «Última sincronización:29/10,17:22», reunión ficticia del01/11 y actividad10:00 de20min. **El programa está presente; «No tenés asignaciones guardadas» corresponde solo a tareas personales, ausentes en esta cuenta.** Se corrige la clasificación inicial: lectura offline física aprobada para este recorrido. No se modificó código ni se debilitó privacidad para obtenerlo. Captura provista por usuario, sin afirmar inspección técnica standalone en esta reconexión (CDP del teléfono no respondió).

Posteriormente confirmó volver a Inicio tras reconectar USB/desactivar modo avión y no ver el programa anterior después de cerrar sesión, desconectar y reabrir offline. No se ejecutó cambio a una segunda cuenta física; las pruebas automatizadas de identidad cubren escenarios adicionales, no equivalen a ese paso físico.

## Pendientes para declarar cierre

1. Los archivos de control/escenario corregidos pasaron la repetición focalizada (reporte `crono-live-fix-report-01a18602`). Falta repetir la suite autenticada completa en una misma corrida y ejecutar variante `/crono`; no presentar la unión de corridas como un full pass único.
2. Si se requiere aceptación multidispositivo completa: probar una segunda cuenta física y más dispositivos/redes; no repetir como pendiente el recorrido ya aprobado de reconexión/logout.
3. Reparar y verificar teardown E2E con todas sus dependencias sin afectar fixtures ajenos; no borrar evidencia por inferencia.
4. Registrar resultados definitivos, cerrar commits locales por unidad y revisar el diff final. Sin push.
5. Antes de producción: backup externo con roles/archivos/configuración y restauración independiente, mantenimiento/compatibilidad, piloto multidispositivo y autorización nueva de release.
