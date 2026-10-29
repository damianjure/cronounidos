# Validación local de auditoría — 29/10/2026

## Resultado y alcance

Las correcciones de `codex/audit-hardening` superaron una actualización de PostgreSQL real, regresiones dirigidas por PostgREST y recorridos de navegador. **No es aceptación de Production, de la suite E2E completa ni de un celular físico.** No hubo push, merge remoto, deploy ni cambios en Supabase compartido.

## Base real descartable

- Proyecto local separado: `crono-audit-01a18602`; API `127.0.0.1:54321`, PostgreSQL `127.0.0.1:54322`.
- Docker/Colima fue consultado antes de iniciarlo; el propietario lo inició desde su Terminal. El daemon respondió aunque `colima status` desde Codex informó un falso negativo. No se reiniciaron ni modificaron los proyectos locales existentes de Crono o Bartolo.
- CLI Supabase instalado `2.121.0`, PostgreSQL 17 de la imagen Supabase. Copia de configuración, plantillas de correo y migraciones, sin archivos de entorno, vínculo remoto ni datos reales.
- Creación desde vacío con **83 migraciones**, hasta `20261029090700`. Después se crearon una cuenta, reunión, parte y participación ficticias.
- Actualización con `migration up --local`: **22 migraciones pendientes**, hasta `20261031100500`; **105 en total**. Sin reset.
- Conservación: el digest de IDs/nombres de las dos personas no cambió; la participación previa conservó persona y estado Confirmado, recibió versión 1 y un único evento Baseline. Esto comprueba este fixture, no toda combinación posible de datos antiguos.

### Regresiones verificadas por HTTP real

1. Login por Auth y embed explícito de membresía/organización sin `PGRST201`.
2. `SELECT note,area_notes FROM block_parts` rechazado para Admin autenticado y `anon` (`42501`); `get_editor_snapshot` autorizado conserva la parte.
3. Participante: lectura de versión/historial, respuesta que sube a versión 2, escritura vieja rechazada (`40001`), estado guardado conservado y firma anterior ausente (`PGRST202`).
4. Repertorio: guardar versión 0, rechazar reemplazo con esa versión vieja (`40001`) y conservar la canción ganadora.
5. Material: cambiar letra, rechazar Preparado con la huella anterior (`40001`), aceptar la huella nueva y consultar Preparado.

La emisión de claves locales del CLI se procesó en memoria; no se copiaron credenciales a estos documentos ni al código cliente.

## Navegador real mediante Playwright MCP

### Lector: 36 comprobaciones aprobadas

Mismo helper de `tests/helpers/offline-browser.mjs`, con aserciones adaptadas al ejecutor MCP; 9 escenarios × raíz y `/crono` × escritorio 1280×800 y móvil emulado 390×844. Servidores de producción aislados, cookies reales, IndexedDB real, SW `v6` y red realmente desactivada desde el contexto del navegador. **La identidad de estos escenarios es un fixture**, no un login:

- Copia antigua sin habilitación oculta.
- Copia vinculada legible sin red.
- Cambio de cuenta oculta la copia ya abierta.
- Revocación entre pestañas oculta aun con borrado de IndexedDB bloqueado por otra conexión.
- Cuenta nueva solo ve la copia reemplazada propia.
- Cambio de generación Auth invalida la habilitación anterior.
- Copia vencida oculta.
- Storage bloqueado: sin contenido privado.
- Cookies bloqueadas de forma independiente: sin contenido privado.

Se agregó `tests/e2e/offline-identity.spec.ts` para incorporar esos escenarios al runner habitual en ambos proyectos.

### Recorrido conectado real: escritorio aprobado

Sin inyectar cookie/grant ni sustituir la API:

1. Login mediante formulario con cuenta ficticia aprobada del stack descartable.
2. Inicio, editor, participantes, repertorio y material responden 200 y cargan su contenido autorizado.
3. Publicación mediante editor y confirmación. La cabecera pasa a borrador separado de la agenda publicada.
4. Sincronización de la app: copia real en IndexedDB con la reunión publicada y sin la nota privada de la parte.
5. Segunda pestaña, red desactivada: el lector muestra la reunión desde la copia y el SW real.
6. Formulario real de Cerrar sesión: redirección a `/salida`, limpieza confirmada, grant eliminado y contenido de la segunda pestaña oculto.
7. Consulta posterior de `/api/offline/snapshot`: 401.

Un intento monolítico de automatizar este recorrido quedó esperando y se interrumpió; se repitió por pasos acotados con contexto identificado, obteniendo los resultados anteriores. Un timeout esperando la palabra equivocada tras publicar fue del harness: la publicación sí se había confirmado. Ninguno de esos intentos se contó como éxito de la suite automática.

## Qué sigue pendiente

- **Runner CLI de Playwright:** el intento dirigido contra Chrome instalado registró 2 fallos de arranque (0/1 ms, `SIGABRT`/`EPERM`), antes de ejecutar el test. No se declara aprobado ese comando ni la suite E2E autenticada completa. El MCP sí pudo ejecutar los recorridos arriba.
- iPhone/Android físicos, Safari/iOS, instalación y actualización de PWA existente, retorno desde suspensión y piloto con dos dispositivos/Wi-Fi.
- Regresión completa de operación en vivo, feedback scheduler/email y todas las combinaciones de roles en el stack real; no sustituirlas por los smoke tests anteriores.
- Revisión independiente, respaldo/restauración operativa de Production y release coordinado de firmas RPC. Sin autorización de salida remota por inferencia.

## Evidencia y reproducción

- Estado de base temporal: `/var/folders/7n/lgd9p30j0sv6ygpwlmtqryhm0000gn/T/crono-audit-stack-01a18602-fs50rugp`.
- Bootstrap y verificador HTTP puntual, locales y de una sola ejecución sobre su fixture: `/private/tmp/crono-audit-bootstrap-01a18602.mjs` y `/private/tmp/crono-postgrest-check-01a18602.mjs`. No son un framework portable ni se incorporan al repositorio.
- Trazas del intento CLI bloqueado: `/private/tmp/crono-offline-cli-results`; reporte `/private/tmp/crono-offline-cli-report`.
- Suite local previa de aplicación: 1110 pruebas/138 archivos, cobertura sobre umbrales, TypeScript y builds correctos. En esta unidad solo se agregaron tests de navegador y documentación; las cifras anteriores no se convierten en tests E2E.

## Cierre de recursos

Se detuvo exclusivamente `crono-audit-01a18602` con respaldo/conservación de volúmenes (`backup: true` confirmado por el CLI), sin `--no-backup` ni `--all`. Se detuvieron los tres servidores temporales 3156/3157/3158. Colima queda como lo inició el propietario; no se cambió autostart ni se borraron volúmenes, cachés o contenedores ajenos. Los contextos aislados de navegador usados por los escenarios se cerraron.
