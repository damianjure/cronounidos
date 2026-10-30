# Cierre de limpieza y regresión funcional — 29/10/2026

## 1. Qué se limpió y qué se conservó

- Única eliminación de código: la constante `move` de `scripts/check-team-function-update-concurrency.mjs`. Era una cadena SQL sin referencias; ese runner prueba borrado directo frente a actualización por RPC. **No era una funcionalidad pendiente.**
- La prueba de mover un rol de equipo sigue en `scripts/check-team-function-concurrency.mjs`, con su propia constante y ambos órdenes de concurrencia. Los dos runners pasaron contra PostgreSQL real después de la limpieza: cuatro carreras, dos conexiones y READ COMMITTED.
- Lint: **0 errores y 0 warnings**. TypeScript con `--noUnusedLocals --noUnusedParameters`: aprobado. Esta revisión no demuestra que todo export sea alcanzable: no se borraron exports, rutas dinámicas ni código reservado para pendientes por una búsqueda textual.
- El índice de documentación y la cabecera del PRD ya no presentan la pausa del 28/10 como estado vigente. Los registros fechados se conservan como historia; STATUS diferencia implementación local, Production y aceptación pendiente.
- No se borraron ramas, worktrees, `.clauderules` ni `.impeccable/` externos.

### Candidatos conservados, no eliminados

Escaneo conservador de imports sobre 233 archivos de `src/`, tomando 85 archivos de App Router/proxy como raíces: 12 candidatos sin camino detectado desde esas raíces. No es un análisis completo de imports dinámicos ni de cada export.

| Candidatos | Clasificación y decisión |
|---|---|
| `ui/badge`, `calendar`, `card`, `input`, `label`, `skeleton` | Componentes base shadcn usados en `tests/ui-bootstrap.test.ts`; no detectados desde rutas actuales. Infraestructura, no una funcionalidad pendiente concreta. Conservar en esta pasada. |
| `ui/dialog`, `drawer`, `select`, `sheet`, `tabs` | Base shadcn sin import detectado en `src/`/tests. Candidatos de limpieza opcional del scaffolding, no evidencia de una función futura aprobada. Se informó al propietario; no se borraron por inferencia. |
| `src/lib/domain.ts` | Referencia de base anterior, consumida por `tests/domain.test.ts` y citada en presentación histórica; no detectada desde rutas actuales. Candidato a consolidar con las implementaciones vigentes y sus tests, no eliminar junto con pruebas sin analizar esa sustitución. No se clasifica como una función pendiente. |

**Validación final de la tanda:** 1114 tests/139 archivos; cobertura V8 sentencias 88,09%, ramas 82,50%, funciones 84,43%, líneas 88,79%, sin bajar umbrales. Lint cero errores/warnings y TypeScript con noUnused aprobados. Build aprobado en copia fría aislada de archivos versionados, sin dotenv ni Supabase conectado. Un intento sobre una carpeta TMP vieja falló por ausencia de su `layout.tsx`; el archivo sí estaba en el checkout y la copia fría compiló. No fue una reparación de código de aplicación.

## 2. Regresión funcional real aprobada

Stack separado `crono-audit-01a18602`, PostgreSQL 17/Auth/PostgREST reales, esquema de 105 migraciones, sin reset y con datos exclusivamente ficticios. Fixture aprobado `51ce1db9`: dos organizaciones y **11 cuentas** (Admin, Producción, lector, Responsable/Colabora/Solo ve de Música, esos tres niveles de Multimedia, pendiente y administrador de otra organización), además de llamadas `anon`.

| Grupo | Comprobaciones aprobadas |
|---|---|
| Editor | Admin publica; lector, pendiente, otra organización y Solo ve no publican. |
| Roles de área | Consulta de repertorio/material por pertenencia al área, sin tarea por reunión; Multimedia sin notas musicales privadas; Solo ve no prepara material; colaboradores sí; perfiles no Admin no se elevan a Admin. No es una enumeración exhaustiva de todos los permisos posibles. |
| Vivo | Inicio autorizado, lectores sin operación/nota privada de parte, instantes reales, reintento de inicio idempotente, comando con versión vieja rechazado. |
| Control y programa | Guardar borrador no cambia ejecución; publicar/cancelar durante el vivo se rechaza; cesión solo a destinatario autorizado; controlador anterior pierde operación; avance de partes, cambio de bloque, finalización y cierre explícito. |
| Scheduler | Extensiones y dos jobs activos; antes de +10 minutos no se crean solicitudes. Se envejeció **solo el fixture** de cierre a once minutos, sin cambiar reloj global; `pg_cron` ejecutó realmente el despacho con `succeeded` y generó solicitudes. Repetir el despacho no duplica. Persona de parte incluida; participación rechazada excluida. No se esperaron diez minutos de reloj. |
| Feedback | Respuesta propia, reintento idéntico idempotente, cambio de respuesta rechazado; no responde otra persona. Texto privado legible por RPC Admin y rechazado para Producción/lector/área/pendiente/otra organización/anon. |
| Cola de email | Roles de navegador, incluido Admin, no reclaman trabajos. Sin destino Vault configurado no hay despacho HTTP remoto. `service_role` reclama; lease falso se rechaza; ACK válido e idéntico se acepta. **El resultado del proveedor es ficticio**: no se envió ningún email ni se certifica Brevo/entrega a bandeja. |

Hubo un primer error del harness por usar `p_version` en lugar de `p_expected_version` en el editor; se corrigió el test, no la API. Los rechazos ahora deben corresponder a códigos de acceso/negocio: una firma RPC mal escrita no cuenta como prueba de permisos.

### Reproducción segura

- `tests/real-local/functional.mjs` se ejecuta **explícitamente**, fuera de la suite unitaria, con `AUDIT_STACK_DIR` apuntando a una copia nueva y dedicada de Supabase cuyo `project_id` sea `crono-audit-*`. API y PostgreSQL se restringen a `127.0.0.1:54321/54322`; se descartan overrides libpq y las claves se procesan en memoria, no en stdout ni archivos de fixtures.
- Crear la copia desde configuración, las 105 migraciones, seed y plantillas ficticias; no copiar `.env`, enlaces remotos ni `.temp`. Debe usar un ID nuevo y puertos locales libres. No resetear otro proyecto para preparar la prueba.
- La cola debe empezar sin trabajos pendientes/retry/processing: el claim del worker es global. El guard falla **antes de crear usuarios** si hay trabajos de otra pasada, en lugar de consumirlos. La pasada aprobada comenzó sin esos trabajos; como conserva evidencia y leases ficticios, no se debe repetir sobre ese volumen sin preparar otro stack descartable. Cuatro tests unitarios verifican estos guards y que un fallo del CLI no filtre su salida.
- Comando: `AUDIT_STACK_DIR=/ruta/al/stack-descartable node tests/real-local/functional.mjs`. Si las herramientas no están en PATH, usar `AUDIT_SUPABASE_BIN` y `AUDIT_PSQL_BIN` con sus rutas. El helper crea un fixture nuevo, no elimina datos al terminar y no instala ni arranca Docker por sí solo.
- Al terminar, detener solo ese proyecto con respaldo/conservación de volúmenes. Nunca usar `--all`, `--no-backup` ni un reset del Supabase compartido.

## 3. Qué significa el punto 5: preparar una publicación segura

No es otra funcionalidad ni una autorización para desplegar. Es la condición previa a tocar Production:

1. **Revisión independiente:** revisar los cambios y sus riesgos con otra mirada; no confundir nuestra propia batería de tests con esa revisión.
2. **Respaldo y restauración:** tener una copia identificada y comprobar en un entorno aislado que se puede recuperar. No basta con que exista un archivo de backup; tampoco el stack ficticio prueba la recuperabilidad de los datos reales.
3. **Release coordinado:** acordar una ventana/estrategia compatible entre app y SQL. Confirmar/quitar participantes, guardar repertorio y preparar material ahora requieren versiones/huellas; la app vieja no es compatible con esas firmas nuevas. Definir orden, verificaciones, responsables y recuperación antes de aplicar nada. Volver simplemente a una UI vieja no garantiza rollback seguro de la base.

Ese punto **no se ejecutó**: no hubo revisión independiente, respaldo de Production ni despliegue en esta tanda. Siguen pendientes la suite E2E CLI completa (fallo de arranque de Chrome del host), el piloto/PWA física y mediciones multidispositivo de Realtime/latencia. Esta regresión de API no certifica la interfaz completa ni el proveedor de email real.

## Cierre de recursos de esta tanda

El intento de detener `crono-audit-01a18602` fue bloqueado dos veces con EPERM aun solicitando ejecución autorizada. Ante el pedido de cierre manual, el propietario respondió **«Lo dejo encendido por ahora»**: se conserva activo por decisión explícita, no se debe detener por inferencia y ya no queda una confirmación de cierre pendiente. No se forzaron locks, borraron volúmenes ni cambiaron opciones de autostart. No se iniciaron servidores Next adicionales para esta regresión de API/SQL.

La matriz funcional y su documentación forman una unidad algo mayor a la guía de 400 líneas, conservada junta porque comparte una reunión/identidades y el flujo completo cierre→cron→feedback. El soporte y sus guards se separaron en su propio commit; no se comprimieron ni recortaron pruebas para ajustar la cifra.
