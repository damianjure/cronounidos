# Diseño — alta de una persona en un equipo con Responsable, con su habilitación

Estado: **alternativa A aprobada por el propietario el 12/12/2026**; solo diseño, sin código ni migraciones. Sigue una tarea de implementación aparte (RED primero, `rls-reviewer`, verificador independiente y OK antes de producción). Origen: F2.3, `odd/tasks/f2-3-program-roster.md` L5 y L6 (12/12/2026). Producción no se toca.

## 1. Qué decidió el propietario y qué hay hoy

- Coordinación (antes «Programa») maneja la nómina del equipo de Programa y de los equipos `program_managed` **sin** Responsable. Con Responsable, la nómina es de él; solo Administración quita a un Responsable (F2.3, L5).
- Cuando Coordinación crea una persona para un equipo que ya tiene Responsable, **ese Responsable debe habilitarla** (L6).
- Hoy, `create_directory_person` con un equipo con Responsable falla entero: es `security invoker` (`supabase/migrations/20261021171458_unified_directory_create.sql:47`) y la política `insert_rows` de `team_memberships` lo rechaza con 42501. La pantalla responde «No tenés permiso para crear personas…» y no dice qué hacer (callejón sin salida).

## 2. Revisión de flujo (DESIGN.md › Revisión de flujo, 7 puntos)

Corrí `node scripts/mapa/check.mjs` con solicitud, acceso, create_directory_person, aprobar, aviso, responsable, programa y coordinación. Esto es lo que ya existe y lo que no.

**1 · Para qué se entra y quién.** Coordinación entra a `/personas` → alta unificada (tarea frecuente: sumar a alguien que llegó). El Responsable entra a mirar pendientes de su equipo (tarea ocasional, debe resolverse en 2 toques desde el aviso). Administración solo interviene si el Responsable no responde.

**2 · Entradas y vueltas.**
- Existe la bandeja «Solicitudes para sumarse a equipos» (`src/components/team-request-inbox.tsx:50`), que se ve en «Por aprobar» (`src/lib/por-aprobar.ts:30`) y en `mi-area/equipo`; sirve a Administración y al Responsable del equipo (`private.leads_team`, `20261105030000_team_join_requests.sql:11`; `list_team_join_requests`, `20261122150000_cross_team_request.sql:62`).
- El alta de Coordinación termina hoy en un error. No hay entrada ni vuelta para el caso «equipo con Responsable».

**3 · Qué se repite en la pantalla.** El mensaje de error del alta repite lo que el selector de equipos ya sabe (el equipo tiene Responsable) pero no lo muestra antes de enviar.

**4 · Qué se repite en otras pantallas (mecanismos parecidos).**

| Ya existe | Qué hace | Archivo:línea | ¿Sirve tal cual? |
|---|---|---|---|
| `team_join_requests` + `resolve_team_request` | La persona (o un Responsable, `request_team_for_person`) pide sumarse a un equipo; decide el Responsable de ese equipo o Administración | `20261105030000_team_join_requests.sql:20`, `20261122150000_cross_team_request.sql:25,76` | **No**: exige una persona **con cuenta** (`user_id not null`; «Person has no account», `:34`). La persona que crea Coordinación no tiene cuenta. |
| `team_responsible_proposals` + `respond_team_responsible` | Propuesta pendiente → acepta o rechaza → avisos a ambos | `20261123110000_team_responsible_acceptance.sql:25,123` | Es el **molde** del flujo (estados, una pendiente por equipo, avisos), no se reusa la tabla. |
| `create_team_person` | El Responsable (o Admin) crea una persona directo en su equipo, con aviso de duplicado y candado | `20261203150000_create_team_person_lock.sql:8,16` | Es la **operación final** que haría la aceptación. |
| `assignment_notifications` + `src/lib/notifications/model.ts` | Avisos internos con el texto armado en la base (`:462`) | `model.ts:48,462` | Sí: se suman tipos, sin pantalla nueva. |
| Ofertas con vencimiento a 30 días | `invitation_team_offers` | `20261122150000_cross_team_request.sql:99` | Referencia para el plazo. |
| Tarea programada | `pg_cron` ya se usa para feedback | `20261016192417_sprint5_feedback_scheduler.sql` | Sirve para marcar vencidas. |

Reutilizar: la bandeja, `leads_team`, los avisos, el patrón de estados y `create_team_person`. Construir: una tabla de solicitudes con **datos de persona** (no una persona).

**5 · Qué sobra o se puede unir.** No crear una segunda bandeja: las solicitudes de alta se suman a la de «Por aprobar» y al `mi-area/equipo` del Responsable, con la misma fila (Aprobar / Rechazar).

**6 · Permisos.** Hallazgos:
- `list_team_join_requests` oculta lo pedido por uno mismo (`r.requested_by is distinct from auth.uid()`, `:76`): Coordinación **no vería el estado de sus propios pedidos**. Hay que darle una lectura propia.
- `create_directory_person` exige `can(org,'assign')`; los datos de contacto exigen `manage_contacts` y el acceso exige `administer` (`20261021171458:55-60`). La solicitud debe pedir solo nombre y nota; contacto y acceso se cargan después con los permisos de siempre.
- «Coordinación» en la base sigue siendo `private.user_is_program_responsible` (`20261103090800_program_responsible_predicate.sql:10`). Manda la base, no la pantalla.

**7 · Nombres.** La base todavía dice «Programa» en los avisos (`private.team_manager_label`, `20261123110000:56`). Los textos nuevos dicen «Coordinación»; el aviso viejo se corrige en la misma migración o queda anotado como pendiente.

**Callejones sin salida detectados:** error 42501 sin camino; Coordinación sin estado de lo pedido; pedido sin respuesta que nunca vence (las solicitudes de `team_join_requests` no tienen vencimiento).

**Prueba con todos los roles:** no aplica todavía (no hay pantalla). Cuando se construya, se prueba con Admin, Coordinación, Responsable, Integrante y Pastor; esta revisión es **parcial** en ese punto.

## 3. Propuesta recomendada (alternativa A): la solicitud lleva los datos y la persona nace al aceptar

Idea: mientras no haya respuesta **no existe ninguna persona**. Nada que limpiar si se rechaza, ningún fantasma en el directorio ni en las nóminas.

### 3.1 Flujo paso a paso

**Coordinación**
1. En el alta de `/personas` elige un equipo con Responsable. El selector lo marca: «Lo habilita su Responsable».
2. Completa nombre, apellido y una nota opcional («Viene de la iglesia X»). El botón dice **«Pedir alta»** (no «Crear»).
3. Ve «Pedido enviado a *Ana Pérez*. Te avisamos cuando responda.» y vuelve a `/personas`.
4. En `/personas` ve una línea «Pedidos de alta · 2 pendientes» con el estado de cada uno. Puede **retirar** un pedido pendiente.
5. Al responder el Responsable recibe aviso: aceptada («Ya está en *Sonido*») o rechazada (con motivo si lo hubo).
6. Si el equipo se queda sin Responsable (lo quita Administración) mientras hay pedidos pendientes, estos pasan a «Sin efecto» y avisa: «*Sonido* ya no tiene Responsable: podés agregar a *Luis* directo.»

**Responsable del equipo**
1. Recibe aviso: «Coordinación pide sumar a *Luis Gómez* a *Sonido*».
2. Un toque lleva a la bandeja (la de «Por aprobar» / `mi-area/equipo`): fila con nombre, nota y quién lo pidió.
3. **Aceptar** o **Rechazar** (motivo opcional, 200 caracteres).
4. Si ya hay alguien con ese nombre, la fila avisa «Ya hay una persona con ese nombre»; ofrece **«Es otra persona»** o rechazar.
5. Al aceptar, la persona queda en el equipo como Integrante sin funciones; las funciones habituales las pone el Responsable desde la ficha como siempre.

**Administración**
- Ve y puede aceptar o rechazar **cualquier** pedido (igual que con las solicitudes actuales). Sirve si el Responsable no está o no responde.
- Recibe aviso solo cuando un pedido **vence**, no en cada paso.
- Sigue siendo la única que quita a un Responsable (L5).

**La persona**
- No ve nada: no tiene cuenta ni existe hasta que se acepta. Si más adelante recibe acceso, entra por la invitación de siempre.

### 3.2 Estados

| Estado | Cuándo | Qué se ve |
|---|---|---|
| Pendiente | Se envió; hay un Responsable | Coordinación: «Esperando a Ana». Responsable y Admin: fila con Aceptar/Rechazar. |
| Aceptada | El Responsable o Admin aceptó | Se creó la persona y quedó en el equipo. El pedido pasa al historial. |
| Rechazada | El Responsable o Admin rechazó | Coordinación ve el motivo. **No se creó nada.** Puede volver a pedir. |
| Vencida | 14 días sin respuesta (a confirmar el plazo) | Aviso a Coordinación y a Administración. No se creó nada. |
| Retirada | Coordinación la cancela | Desaparece de la bandeja del Responsable. |
| Sin efecto | El equipo quedó sin Responsable | Coordinación puede crearla directo. |

Los estados `Retirada` y `Sin efecto` son internos (`cancelled`); la pantalla de Coordinación los distingue por el texto.

### 3.3 Qué pasa con la persona si se rechaza o vence

Nada: no hay fila en `people`. Se guarda el pedido (nombre, nota, quién, cuándo, quién decidió) solo como historial de la solicitud, visible para quien pidió, para el Responsable del equipo y para Administración. Si Coordinación vuelve a pedir lo mismo, es un pedido nuevo.

### 3.4 Avisos (tipos nuevos en `assignment_notifications`)

Texto armado en la base, como `responsible_proposed` (`model.ts:462`):

- `team_person_requested` → Responsable: «Coordinación pide sumar a *Luis Gómez* a *Sonido*».
- `team_person_accepted` → Coordinación: «*Luis Gómez* ya está en *Sonido*».
- `team_person_rejected` → Coordinación: «*Sonido* no sumó a *Luis Gómez*» + motivo.
- `team_person_expired` → Coordinación y Administración: «Nadie respondió el pedido de *Luis Gómez* para *Sonido*».
- `team_person_void` → Coordinación: «*Sonido* ya no tiene Responsable: podés agregar a *Luis Gómez* directo».

### 3.5 Permisos y RLS necesarios

Migración aditiva nueva (no se edita ninguna versionada), con `rls-reviewer` antes de fusionar.

- Tabla `public.team_person_requests` (`org_id`, `team_id`, `requested_by`, `first_name`, `last_name`, `note`, `status`, `expires_at`, `decided_by`, `decided_at`, `decision_note`, `person_id` al aceptar, `request_id` para idempotencia). RLS activada; **sin** políticas de inserción, actualización ni borrado; escritura solo por funciones.
- Lectura (`read_rows`): `requested_by = auth.uid()` o `private.can(org,'administer')` o `private.leads_team(org, team)`. Sin lectura para Integrante ni Pastor.
- `private.can_request_team_person(org, team)`: `private.user_is_program_responsible(org, auth.uid())` o `administer`, y el equipo activo **con** Responsable. Security definer, `search_path = ''`, revocada de `public`/`anon`, concedida a `authenticated`.
- `public.request_team_person(p_org, p_team, p_first, p_last, p_note, p_request)`: valida lo anterior, límites de largo (iguales a `create_team_person`), idempotente por `p_request`, una pendiente por equipo y nombre normalizado, tope de 20 pendientes por persona que pide. Crea el aviso al Responsable.
- `public.resolve_team_person_request(p_request, p_accept, p_note, p_allow_duplicate)`: acepta quien lidera ese equipo o Administración; **nunca** quien pidió (mismo criterio que `resolve_team_request`). Al aceptar corre la misma lógica que `create_team_person` (candado por nombre, aviso de duplicado) con el permiso de quien decide.
- `public.cancel_team_person_request(p_request)`: solo quien pidió, solo si está pendiente.
- `public.list_team_person_requests(p_org, p_team)`: devuelve a cada rol solo lo suyo.
- Tarea programada diaria (`pg_cron`, como el feedback) que marca vencidas y avisa; se arma como función `private` revocada.
- **No se toca** `create_directory_person` ni `can_edit_team_roster` (F2.3 queda igual). La pantalla solo cambia el botón y llama a otra función.

Pruebas RLS mínimas (PGlite): Coordinación pide en equipo con Responsable (ok) y sin Responsable (rechazado: ahí crea directo); Responsable A no ve ni resuelve pedidos del equipo B; quien pide no se auto-acepta; Integrante y Pastor no leen nada; aceptar crea persona y membresía; rechazar y vencer no dejan filas en `people`; repetir con el mismo `p_request` no duplica; Administración resuelve cualquiera.

### 3.6 Textos cortos

- Botón en el alta: **«Pedir alta»**. Aviso bajo el selector: «Lo habilita su Responsable.»
- Confirmación: «Pedido enviado a *Ana*. Te avisamos cuando responda.»
- Estado: «Esperando a *Ana* · hace 2 días».
- Fila del Responsable: «*Luis Gómez* · lo pide Coordinación» + «Aceptar» / «Rechazar».
- Rechazo (motivo opcional): «¿Por qué no? (opcional)».
- Duplicado: «Ya hay una persona con ese nombre.» + «Es otra persona».
- Vacío de Coordinación: «No tenés pedidos pendientes.»

## 4. Alternativas

| | Qué es | Costo | Riesgo y problema |
|---|---|---|---|
| **A (recomendada)** | La solicitud lleva nombre y nota; la persona se crea al aceptar | 1 migración (tabla, 4 funciones, tarea programada), 5 tipos de aviso, 1 fila nueva en la bandeja existente, 1 bloque en `/personas`, pruebas RLS. Unas 400 a 600 líneas con tests; riesgo alto de RLS (`rls-reviewer`, verificador independiente). | Los datos de contacto no viajan en el pedido; se cargan después. |
| **B** | La persona se crea ya (inactiva) y entra a una nómina «pendiente»; el Responsable la activa | Mismo nivel de migración **más** un estado nuevo en `team_memberships` que hoy cuentan nóminas, cobertura y cronogramas (`team_memberships` se lee en muchos lugares). Bastante más que A. | Si se rechaza hay que borrar o archivar una persona ya vista en el directorio; huecos de privacidad. No lo recomiendo. |
| **C** | Sin tabla: un botón «Avisar al Responsable» que manda un aviso con el nombre; el Responsable la crea él con `create_team_person` | Mínimo: 1 tipo de aviso y un botón; sin RLS nueva. Unas 80 líneas. | El Responsable vuelve a escribir los datos; no hay estado, ni vencimiento, ni rechazo registrado: Coordinación no sabe si se hizo. Es un parche, no el flujo que pidió el propietario. |

## 5. Supuestos a confirmar (no cambian el diseño, se anotan)

- **Alcance de equipos:** el pedido vale para **cualquier** equipo activo con Responsable (no solo los `program_managed` que lo cedieron), porque en el alta unificada Coordinación elige entre todos. Con aprobación del Responsable no abre un hueco de permisos.
- **Persona nueva solamente.** Sumar a una persona ya existente a otro equipo sigue por `request_team_for_person` (necesita cuenta; `20261122150000_cross_team_request.sql:25`). Un hueco aparte: una persona existente **sin** cuenta no tiene hoy camino.
- **Plazo de vencimiento:** 14 días (las ofertas duran 30, `:99`).
- **Persona con varios equipos en un alta:** el alta unificada acepta hasta 50 equipos (`20261021171458:55`); si entre ellos hay uno con Responsable, la parte de ese equipo va como pedido y el resto se crea ya. A definir al implementar para no volver a fallar «entero».

## 6. Decisión (12/12/2026)

El propietario aprobó la **alternativa A**: el pedido lleva los datos y la persona se crea recién cuando el Responsable la acepta. Los supuestos de la sección 5 quedan como vigentes salvo que diga otra cosa; el de «varios equipos en un alta» se define al implementar. **Definido el 12/12/2026:** un equipo con Responsable se pide solo; el motivo del rechazo aparece recién al tocar «Rechazar»; el vencimiento queda en 14 días.
