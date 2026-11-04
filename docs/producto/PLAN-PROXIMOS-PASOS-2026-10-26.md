# Crono US — plan de próximos pasos (26/10/2026)

Este plan resume tres rondas de revisión, todas de solo lectura:

1. Una discusión entre dos agentes, uno de producto y otro de ingeniería.
2. Cinco subagentes temáticos: inventario, Roadmap V2, fichas de módulos, permisos/RLS y calidad/piloto.
3. Un debate entre tres agentes (analista de mercado, arquitecto y operador de domingo escéptico), que incluyó un benchmark con Planning Center, Elvanto, ChurchTools, Stagetimer y Rundown Studio.

**Estado (27/10/2026):** el propietario aprobó empezar; los pasos 0 a 2 y partes de los pasos 4 y 5 están implementados en el [PR #7](https://github.com/damianjure/cronounidos/pull/7). Lo que queda está en [PENDIENTES-2026-10-27.md](../archivo/PENDIENTES-2026-10-27.md). Las decisiones 1 y 3 están resueltas; el resto de este documento conserva el texto original de la propuesta.

## 1. Veredicto

- **El núcleo es sólido y ya está en Production.** El vivo usa bloqueo, versión e idempotencia. Lo publicado es inmutable. La única superficie anónima es `public_agenda`.
- **El diferencial real es la integración en una PWA en español, sin pago por puesto.** La app junta cobertura con roles críticos, el plan publicado conectado al vivo (planificado contra real y ETA), la agenda pública segura y el feedback privado. Ningún producto revisado reúne todo eso.
- **El riesgo no es técnico, es de foco.** Los criterios C01–C62 se definieron en un día y sin entrevistas a operadores.
- **Ganar depende de dos cosas:** confiabilidad un domingo con mala señal y menos fricción para el voluntario. La granularidad de permisos no suma.

## 2. Lo que ya está construido

### Funciones disponibles

- **Agenda pública.** `public_agenda` es la única RPC anónima.
- **Editor.** Separa borrador y publicado, con control de versión.
- **Personas, equipos y roles.**
- **Asignaciones y confirmaciones.** Incluyen reemplazos, intercambios (`swap_requests`) y no disponibilidad con motivo y guarda (`person_unavailability`).
- **Cobertura.**
- **Modo vivo.** Incluye `transition_live`, Realtime, mensajes en vivo y "Vista escenario" (`live-console.tsx:407`).
- **Feedback** a los 10 minutos del cierre, con correo vía Brevo.
- **Avisos de asignación** dentro de la app.
- **Catálogo de canciones.**
- **Reportes.**
- **PWA en código.**

### Lo que todavía no tiene código

No hay código de V2-1 a V2-5 ni de los módulos del 26/10 (Música, Sonido, Stream, Multimedia, Escenario). Son solo documentación.

## 3. Hechos verificados que condicionan el plan

| Hecho | Evidencia | Consecuencia |
|---|---|---|
| Sin señal la app queda vacía | `public/sw.js:22` solo cachea el shell y `offline.html` ("No API, authenticated document… is ever cached") | El uso sin conexión de "lo mío" es una prioridad |
| El editor se invalida al iniciar el vivo **a propósito** | `sprint4_live_operations.sql:78-79`: comentario "Invalidate editors opened before the live freeze" y `update meetings set version=version+1`. `meeting_live_state.version` ya existe | No hace falta una "versión del vivo". Es una decisión de producto: quitar la línea y agregar un test, o mantenerla con un mensaje claro |
| `/inicio` cae entero | Lo provoca el `throw` explícito de `inicio/page.tsx:41-49`. supabase-js devuelve los errores como valor, no rechaza la promesa | La solución es degradar por tarjeta revisando el `.error` de cada consulta, no `Promise.allSettled` |
| La latencia la domina el jitter aleatorio | `REALTIME_JITTER_MS = 2500` uniforme (`live-console.tsx:32,180-183`). Postgres Changes autoriza cada evento por suscriptor | Un criterio "p95 ≤ 3 s" mide el azar. Conviene Realtime Broadcast con el estado en el payload |
| Lo publicado es inmutable | `freeze_block` + `freeze_content` (`foundation.sql:134-142,194-200`) | Publicar Música aparte requiere su propia revisión |
| Los permisos son planos | `permission_grants(org, user, team?, permission)` (`foundation.sql:34-37`) | Se congela el modelo por encuentro. Un controlador único con traspaso alcanza por ahora |
| La observabilidad es casi nula | 2 `console.*` en `src`. `catch {}` en `api/internal/feedback-email/route.ts:38` | Sin logs, el piloto no se puede leer |
| La cobertura de tests es engañosa | El umbral del 80 % se aplica a 17 de 176 archivos (`vitest.config.ts`) | Hay que ampliar `include` y fijar un umbral realista |
| Hay dependencias muertas | `serwist` y `@serwist/next` no se usan (`package.json:42,74`) | Quitarlas |

## 4. Decisiones del propietario

1. **Bump de versión al iniciar el vivo:** quitarlo (y permitir seguir editando el borrador, según `DECISIONS.md:78`) o mantenerlo con un mensaje claro.
2. **Canal de correo por área.** La decisión ya está registrada (`DECISIONS.md:22-25`). La propuesta es que arranque **apagado** y que, cuando se active, salga como **resumen diario agrupado**, nunca un correo por publicación. Los avisos inmediatos quedan solo para lo que pide una acción de la persona: asignación, rechazo o reemplazo.
3. **Uso sin conexión:** qué datos se guardan y por cuánto tiempo. La propuesta es "lo mío", el programa publicado y el repertorio de las próximas reuniones, con vencimiento a 7 días.
4. **Objetivo de latencia del vivo**, a validar en el piloto con Broadcast.
5. **Escenario:** la estructura de la tarea sigue abierta (`ESCENARIO:44`). Por ahora alcanza con notas por bloque.

## 5. Orden de trabajo

| # | Paso | Tamaño | Notas |
|---|---|---|---|
| 0 | **Higiene y observabilidad** | S | Ver el detalle debajo |
| 1 | **Arreglos del domingo** | M | Ver el detalle debajo |
| 2 | **Uso sin conexión en solo lectura** | M | Riesgo de seguridad, con verificador independiente |
| 2b | **Pedidos mínimos** (descongelado el 27/10) | S–M | Antes del piloto; detalle debajo |
| 3 | **Piloto físico con voluntarios reales** | M | Guion en la sección 7 |
| 4 | **V2-3 "Mío / Mi equipo" con resumen de cambios** | M | — |
| 5 | **Menos fricción para el voluntario** | S–M | — |
| 6 | **Música mínima** | M | — |
| 7 | **V2-2 dependencias de equipos**, luego "Necesita a mi equipo" y la vista Técnica | M | — |

**Paso 2b, pedidos mínimos (decisión del propietario, 27/10/2026):**
- Un pedido tiene texto, reunión, quien lo envía, área o persona destinataria y estado: pendiente o respondido. Una respuesta de texto lo marca respondido; en un área responden el responsable o sus colaboradores, y se ve quién respondió.
- Pueden enviarlo los responsables de área, Producción y el pastor (decisión del 27/10); lo leen quien lo envió, los destinatarios y Producción de la reunión. Caso guía: Multimedia pide al pastor los versículos de la prédica.
- Fuera de alcance: chat, hilos largos, derivación, adjuntos, correo y estados intermedios.
- Con RLS y pruebas negativas: nadie fuera de esos tres grupos lee el pedido.

**Paso 0, higiene y observabilidad:**
- Helper `src/lib/log.ts`, con JSON de una línea y sin PII.
- Log en el worker de feedback.
- Beacon de errores de cliente y de caída a polling.
- Hook `pre-push` con lint, typecheck y test, porque `main` no se puede proteger sin GitHub Pro.
- Quitar Serwist.
- Ampliar la cobertura.
- Corregir PRD.md:2, DATABASE.md y STATUS.md:173.

**Paso 1, arreglos del domingo:**
- Aplicar la decisión 1 sobre el bump, con su test.
- Degradar `/inicio` por tarjeta.
- Prototipar Broadcast con el payload `{version, activeBlockId, serverNow, startedAt}` y dejar polling de respaldo.
- Arreglar el flake de `feedback.spec.ts` con `expect.poll`.

**Paso 2, uso sin conexión en solo lectura:**
- Guardar solo "lo mío", el programa publicado y el repertorio, nunca notas privadas.
- Usar una clave por `user_id` y borrar si cambia el usuario.
- Que IndexedDB también se limpie en `LOGOUT` y en `/salida`, que hoy solo borran Cache Storage.
- Vencimiento a 7 días y la marca "última sincronización hh:mm".
- El vivo sigue siempre en línea.

**Paso 3, piloto físico.** Participan un músico, el sonidista, la persona de stream y alguien con un Android de gama baja, no solo líderes.

**Paso 4, V2-3 "Mío / Mi equipo".** Amplía el diff de avisos, que hoy solo compara fecha y hora (`assignment_notifications_hardening.sql:73-84`), a orden, duración, canción y tonalidad.

**Paso 5, menos fricción para el voluntario:**
- Motivo obligatorio al rechazar, con aviso al líder (como Elvanto).
- **Tomar y ceder control del vivo** con un solo controlador, con confirmación y registro (como Planning Center LIVE): dos columnas en `meeting_live_state` (`controller_user_id`, `taken_at`) y un chequeo en `transition_live`.
- Botón **"compartir por WhatsApp"** que apunte a la agenda pública existente. Es un link, no una integración.
- Revisar la duración de la sesión para no pedir contraseña un domingo.

**Paso 6, Música mínima.**
- Una revisión de área **normalizada**, con el mismo patrón `freeze_block` y tablas tipadas con FK a `songs`, sin jsonb, como pide AGENTS.md.
- Se publica solo antes del vivo y avisa una sola vez, en forma agrupada.
- Antes de construirla, validar si alcanza con una marca de "repertorio visible para el equipo" sobre la misma reunión.

**Paso 7, V2-2 dependencias de equipos.** La vista Técnica (Sonido y Stream) se arma con notas técnicas por bloque, sin módulos separados.

**Congelado hasta que el piloto muestre necesidad:**
- Nuevas iteraciones C##.
- Conductor por tramos con ratificación.
- `scoped_grants` y `area_grants` (permisos por encuentro).
- Publicación separada para Sonido, Stream, Multimedia y Escenario.
- Correo por cada publicación.
- Escenario como módulo.
- Revisores y colaboradores con vencimiento (C51–C62).
- Cues V2-5.
- Solicitudes del pastor más allá de los pedidos mínimos del paso 2b (C21–C25: derivación, historial, notificaciones).
- Autoprogramación.
- Servidor local tipo Stagetimer desktop.
- Enlace de invitado sin cuenta, porque amplía la superficie anónima.

## 6. Notas de diseño para cuando se descongele

- **Una sola tabla de permisos con alcance y vencimiento.** Por ejemplo `scoped_grants(subject, permission, meeting_id?, team_id?, expires_at, revoked_at)`, con una función nueva `private.can_in_meeting` que no modifique `private.can`. Es mejor que tres sistemas paralelos. Referencia: relaciones con vencimiento de SpiceDB.
- **Un solo `notification_outbox` general**, que generalice el outbox de feedback, en lugar de uno por funcionalidad.
- **Tramos referenciados por rango de `client_key`**, resuelto contra `meeting_live_state.revision_id`, nunca por `block_ids uuid[]`. Los ids cambian por revisión.
- **Referencias por `client_key` validadas al publicar**, para no dejar huérfanos.
- **Un manifiesto `capabilities` en el snapshot del vivo**, para que la UI no recalcule reglas.
- **Partir del snapshot vigente.** `get_live_snapshot` se redefinió cuatro veces; toda migración nueva debe partir de `20261025090000_one_time_guests.sql`.

## 7. Guion del piloto físico

**Preparación:**
- Una reunión ficticia de 8 a 12 bloques.
- La PWA instalada en Android (incluido uno de gama baja) y en iPhone.
- Un operador, 2 o 3 pantallas y una tablet vieja con la "Vista escenario".
- Un cronómetro de referencia.
- 20 a 30 conexiones simuladas para ver la carga real.

**Checklist:**
1. Instalar la PWA en los dos sistemas.
2. Abrir el repertorio y "lo mío" **en modo avión**.
3. Iniciar sesión y abrir `/inicio` en la red de la iglesia.
4. Con un editor abierto, iniciar el vivo y verificar el comportamiento acordado en la decisión 1.
5. Hacer 10 avances y medir la latencia de cada pantalla, con Broadcast y sin él.
6. Cortar el Wi-Fi 30 s y reconectar.
7. Bloquear y desbloquear el teléfono.
8. Tomar y ceder el control entre dos operadores.
9. Revisar si la "Vista escenario" se lee a 3 m, de día y con poca luz.
10. Cerrar la reunión y verificar el feedback.
11. Hacer una confirmación masiva desde el celular.
12. Preguntar: "¿te enteraste del cambio de tono sin que te avisen por WhatsApp?".

**Criterios de éxito:**
- p95 de avance de 1 s o menos con Broadcast.
- Ninguna pantalla desincronizada 10 s después de reconectar.
- Deriva de 1 s o menos en 30 minutos.
- "Lo mío" se ve sin conexión.
- Ningún error bloqueante.
- Cada voluntario completa sus tareas sin ayuda.

Los resultados se registran en `STATUS.md`.

## 8. Ideas tomadas del mercado

- **Planning Center:** Music Stand guarda los últimos planes sin conexión; LIVE usa un solo controlador con traspaso; reprograma los rechazos (la autoprogramación queda congelada).
- **Elvanto:** pide motivo obligatorio al rechazar y avisa al líder.
- **Stagetimer y Rundown Studio:** separan pantalla, controlador y moderador, e incluyen una vista de retorno legible. Crono US ya tiene "Vista escenario", así que se valida en el piloto.
- **Gestión de avisos:** agrupar los correos (más correos, más ignorados) y usar WhatsApp como canal de respaldo, porque el push web en iPhone exige la PWA instalada.
