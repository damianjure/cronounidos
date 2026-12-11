# Plan para dejar Crono Unidos lista para la prueba con gente real

Borrador del 14/11/2026, hecho por un agente de planificación (Opus 5.5, esfuerzo medio) leyendo [PENDIENTES-DE-REVISION.md](PENDIENTES-DE-REVISION.md), [PENDIENTES.md](../PENDIENTES.md) y [DECISIONS.md](../DECISIONS.md), con el informe de la pasada, `STATUS.md` y `PRD.md` de contexto. **Todavía no fue criticado ni aprobado.** Los ids (EDIT-1, VIVO-2, ADM-1…) son los de PENDIENTES-DE-REVISION.

## Hechos que cambian el plan

- La rama `fix/pasada-android-urgentes` **no está en `main` ni en producción**. Lleva el arreglo del 404 del repertorio, `ConfirmForm` y la migración `20261201090000`.
- Esa migración tiene fecha del 01/12/2026 (a futuro): toda migración nueva necesita un timestamp mayor; si no, hace falta `--include-all` cada vez.
- Preview y Producción usan **el mismo proyecto de Supabase** (`ivmhgizuofxdvvvzdxnl`); no hay base de pruebas aparte. Plan Free: sin PITR.
- La copia sin conexión ya filtra: solo guarda «lo mío», programas publicados y títulos de canciones; **no guarda datos de Personas** (`src/lib/offline/model.ts`). Baja el riesgo de privacidad de M5.
- `ConfirmForm` confirma solo con `onSubmit` en el cliente: antes de hidratar, el `action` corre sin preguntar. `globals.css:3316` pisa el `touch-action: none` de `:1138`. Ambos confirmados.

## A. Criterio de «lista para que la gente la pruebe»

Dos puertas: **P1** para invitar probadores (8 a 12 personas, reuniones ficticias «[Prueba]») y **P2** para el primer domingo real con la app como fuente de verdad.

### P1 — Resuelto antes de invitar

| # | Criterio comprobable | Riesgo que evita | Tanda |
| --- | --- | --- | --- |
| 1 | `main` contiene `fix/pasada-android-urgentes`; `migration list --linked` 274 de 274; `rls-reviewer` aprobó `20261201090000`; STATUS al día. | Producción sin el arreglo del 404 ni la confirmación | T0 |
| 2 | En el panel de Supabase las plantillas de invitación, alta, recuperación y cambio de correo usan `token_hash`; SMTP propio activo y límite de correos alcanza para ~20 invitaciones. | Que nadie entre por invitación (A3); el límite por defecto es 2 correos/hora | T0 |
| 3 | Ninguna acción destructiva se envía sin confirmar, aunque falte JavaScript; prueba real de `ConfirmForm` y lista única de botones «danger» con su test. | Borrados de un toque con conexión lenta | T1 |
| 4 | El editor no pierde ni rechaza guardados (EDIT-1, 2, 3); un error ajeno al guardado no apaga el autosave (EDIT-6); los botones de revisión no quedan colgados (EDIT-4). | Pérdida de datos | T2 |
| 5 | Arrastre táctil en Chrome Android (ESTILOS-1); el editor no desborda a 360 px. | Tarea T1 con personas | T3 |
| 6 | Vivo: suplente y «Ceder a…» ofrecen solo personas que el servidor acepta; «Tomar el control» explica junto al botón por qué no pudo; sin control no se ofrece «Finalizar y avanzar»; sin red dice «no se envió», **no encola** y re-sincroniza antes de operar; el aviso rojo se borra al recuperarse. | Operación en vivo un domingo | T4 (a–c) |
| 7 | Guardar la ficha de una cuenta no borra cargos de equipos archivados (ADM-1); un permiso derivado no se revoca suelto (ADM-3); queda decidida y aplicada la regla de Responsables por equipo (DB-1). | Permisos perdidos sin aviso | T5 (a–b) |
| 8 | Inicio no ofrece «Confirmo» sobre una asignación ya respondida (CONF-1/8); textos de privacidad del feedback coinciden con la regla (MC-2); el login acepta contraseñas viejas de menos de 10 caracteres (AUTH-1); un tipo de aviso desconocido no tira la bandeja (COMP-3). | Tarea T2; promesa de privacidad equivocada; no poder entrar | T7 |
| 9 | La copia sin conexión se guarda en una sola transacción (COMP-1) y se borra cuando el servidor cierra la sesión (SW-1/AUTH-7); la cabecera no muestra «Ingresar» con sesión (COMP-11). | Privacidad en teléfono compartido | T6 |
| 10 | Pasan `npm run verify -- --e2e-auth`, `npm run test:rls` y `npm run test:concurrency`; ensayo general hecho una vez con el propietario; `db dump` de producción guardado fuera del repo. | Poder volver atrás | §E |

### P2 — Antes del primer domingo real (con la app ya en prueba)

Resto de T4 (VIVO-4/5/6/9/11, COMP-5), T5-c (DB-3), CRONO-5, prueba de TalkBack y de corte de wifi real, Google probado en producción o apagado.

### Después, con la app en uso

T8 (toasts, biblioteca de canciones, paralelo/plantilla/duplicar, persona en uso, notas, R-23), T9 (errores que salen como 500), T10 (rendimiento, medido con datos reales), T11 (CSS gradual), T12 (deuda de base de datos y pruebas) y los pendientes E15–E20 no recorridos.

### Se difiere o descarta explícitamente

| Ítem | Motivo |
| --- | --- |
| ESTILOS-2/12 (partir `globals.css`, espejo móvil) | Alto riesgo de regresión visual, poco beneficio para el probador |
| EDIT-14 (partir el editor de 2.148 líneas) | Solo lo que T2 necesita para tener pruebas |
| DB-2/DB-8 (reescribir funciones parchadas) | Costoso; se mitiga con la regla de §F |
| AUTH-8 (`getClaims`), MC-4 (más de 6 equipos) | Optimización / caso latente |
| P16/P17 retención, Web Push, WhatsApp, ProPresenter | Decisiones vigentes |
| Correo de feedback (Brevo) | Bloqueo de IP sin resolver; alcanza el aviso dentro de la app |
| Paleta y tarjeta oscura (P19) | Decisión estética abierta; no afecta la prueba |

## B. Decisiones del propietario que faltan

| # | Decisión | Recomendación | Bloquea | ¿P1? |
| --- | --- | --- | --- | --- |
| D1 | ¿2 Responsables por equipo? | **No: uno solo.** Índice único parcial en `area_roles(team_id) where level='responsible'`, después de contar duplicados en producción (solo lectura). La co-conducción se resuelve con un Integrante con facultades. | T5-b (DB-1), E17 T3 | Sí |
| D2 | ¿La autora ve su feedback? AGENTS.md:17 dice que sí; la pantalla dice «No podés ver lo que escribiste». | Que lo vea, solo lectura. Si no, cambiar la regla. | MC-2 | Sí |
| D3 | ¿Dónde se prueba? | Organización real de producción con reuniones «[Prueba]» y probadores reales. **No** una organización aparte (con dos organizaciones aprobadas, `ensure_my_person` devuelve `ambiguous`). | §E | Sí |
| D4 | Duración de sesión en Supabase (los hallazgos citan 72 h de inactividad y 168 h de tope, sin verificar en el panel) | Si están activos, subir inactividad a 14–30 días y quitar el tope fijo. | Primera impresión, CRONO-5 | Sí (verificar) |
| D5 | Sesión vencida en medio de una edición | Conservar el borrador en memoria y mostrar «Tu sesión venció: ingresá en otra pestaña y tocá Reintentar». No usar `localStorage`. | T2-c, CRONO-5 | No (P2) |
| D6 | Copia sin conexión durante la prueba | Mantenerla con los arreglos de T6; alternativa: interruptor para apagarla. | T6 | No |
| D7 | Google en la prueba | Ocultar el botón hasta probarlo en producción. | T0 | Sí |
| D8 | Canal de feedback de los probadores | Usar lo existente («Enviar una observación» y feedback a los 10 min); opcional «Contar un problema» en Más con tabla nueva `app_reports` (migración + `rls-reviewer`, M). Mientras tanto: grupo de WhatsApp más la hoja T1–T5. | §E | No |
| D9 | Reemplazo tras «No disponible» | No hace falta decidir: el flujo existe (`/puestos` «Reemplazar»); solo enlazarlo desde la tarjeta. | T7 | No |
| D10 | Quién invita a Pastor con entrada directa | Solo Administración durante la prueba. | — | No |
| D11 | Menores: E20-a/b, R-16, dónde se muestra la serie, texto de aprobación de E12 T5 | Validar en una sesión de 15 minutos. | — | No |

## C. Plan por tandas

Una rama por tanda, tramos de ~400 líneas, cada tramo con una prueba que falla primero. Migraciones con timestamp mayor a `20261201090000` y un rango reservado por tanda (T4: `202612021…`, T5: `202612031…`); para redefinir una función se toma su cuerpo de `pg_get_functiondef` sobre la base local con las 274 migraciones, nunca de una migración vieja (DB-2).

| Tanda | Objetivo y qué cierra | Áreas principales | RLS / migración | Pruebas a agregar | Tam. | Depende | Riesgo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T0 · Cerrar lo abierto, producción al día** | Base limpia. Parte 1 («Faltan STATUS y rls-reviewer», test real de ConfirmForm), PEND 2, 3, Cierre, DB-9 (verificación), limpieza de §G. | STATUS, PENDIENTES, `tests/confirm-form.test.tsx`, `supabase/config.toml`, `tsconfig.json` | `rls-reviewer` sobre `20261201090000`; `db push --include-all --dry-run`, luego real | ConfirmForm con interacción (cancelar no envía, confirmar una vez, conserva `submitter`) | S | — | Bajo |
| **T1 · Confirmar sin JS** | Ningún borrado de un toque, con o sin hidratar. Parte 1 (JS, otros borrados, un diálogo por integrante, texto duplicado, simplificar), PEND 1 (incluye borrar canción), CRONO-4, COMP-10, COMP-13, MC-15. | `confirm-form`, `ui/confirm-dialog`, `ui/reason-dialog`, `submit-button`, `personas/page`, `notas/[id]`, `cronograma/catalogos`, `contenidos` | No | Botón deshabilitado hasta hidratar; campo `confirmed=1` que exige el servidor; lista única de acciones destructivas que falla si aparece un «danger» sin confirmar; CRONO-4 con 0 filas no dice «Cambio guardado» | S–M | T0 | Bajo |
| **T2 · Editor: un solo dueño del guardado** | EDIT-1 a 9, 13, 15, CRONO-5 (camino del editor), D5. Tramo a: controlador de guardado con reductor y pruebas, sin cambiar comportamiento. b: pausas (diálogo de publicar, hoja abierta) y snapshot fresco al publicar. c: errores separados, conservar lo escrito si falla, `try/finally`, idempotencia de `createPerson`, sesión vencida. d: `readOnly` en vez de `fieldset disabled` (EDIT-7), EDIT-8 compara contenido, EDIT-9, EDIT-15. | `meeting-editor.tsx`, `lib/editor/{transaction,recovery}`, `review-panel`, `responsible-picker`, `cronograma/actions.ts` | No | Autosave vs publicar, vs hoja de edición, vs falla de red; E2E ampliar `editor-queue.spec.ts` | M–L | T3 (mismo archivo; T3 es chica) | Medio: núcleo del borrador |
| **T3 · Editor táctil** | ESTILOS-1, 9, 8 (solo editor); PEND 8 y «Arrastrar salta». | Sección del editor en `globals.css`, `tests/editor-phase1.test.ts:140`, dnd en `meeting-editor.tsx` | No | Corregir la prueba que fija `manipulation`; CSS de «Agregar aquí» oculto al arrastrar; E2E móvil a 360 px con la reunión de 660 min | S | T0 | Bajo |
| **T4 · Vivo robusto** | VIVO-1 a 15, A1, M6, M7, COMP-5, PEND 6, E15 T9. **a** (sin migración): `runAction` común, error junto al botón, borrar `message` al recuperarse, «no se envió» sin cola, re-sincronizar antes de operar, `safeParse`. **b**: candidatos de suplente y cesión con la misma regla que valida el servidor, sin quien cede, recarga al abrir (en PGlite: toda persona ofrecida es aceptada por `set_live_substitute` y por la cesión). **c**: el snapshot trae «puede tomar» / «tiene el control»; se ocultan «Tomar»/«Finalizar». **d**: efecto sin re-suscripción por `serverNow`, guarda de secuencia en `refresh`, jitter. **e**: broadcast con `interrupted` y cesión, contador local, «adelantado» entre días, banner. | `components/live/*`, `lib/live/*`, `en-vivo/[id]/actions.ts`, `use-wake-lock`, `live-message-banner` | **Sí** (b, c, e) con `rls-reviewer` | E2E con dos contextos en `live-control.spec.ts` incl. `setOffline` | L | T0; coordinar con T5 si toca un predicado compartido de «es Responsable» | **Alto**; correr `test:concurrency` |
| **T5 · Permisos de Responsable, equipos y ficha** | ADM-1, 2, 3, 6, 9, 12, 15; DB-1 (D1), DB-3, DB-5; E17 T3; PEND 5. **a**: la ficha conserva y avisa cargos de equipos archivados; reemplazo con versión. **b**: permisos derivados no revocables; índice único con consulta previa de duplicados. **c** (P2): filtro `teams.active`, oráculo de existencia, prueba del directorio con «ver personas» encendido. | `administracion/personas/[userId]/*`, `administracion/page+actions`, `lib/area-roles`, migraciones de `save_member_access_core`, `can_manage_area`, `area_level`, `resolve_team_request` | **Sí**, `rls-reviewer` obligatorio | Una por hallazgo | M | T0, D1 | Alto: permisos |
| **T6 · Copia sin conexión y cierres de sesión** | COMP-1, 2, 11, 14, 15; SW-1; AUTH-3 (reautenticar); AUTH-7; PEND 4; M5. Una transacción y `authorize` después del `await`; si `proxy` no ve usuario pero sí la cookie de identidad, la revoca; `onblocked` no cuenta como borrado. | `lib/offline/*`, `public/sw.js`, `offline-reader.js`, `logout-cleanup`, `proxy.ts`, `auth/actions.ts`, `use-nav-context`, `shell` | No | Paridad de TTL entre lector y `model.ts`; ampliar `logout-cache.spec.ts` con sesión vencida en el servidor | S–M | T0, D6 | Medio |
| **T7 · Lo que ve un voluntario** | CONF-1 a 9, 14; COMP-3; MC-1, MC-2 (D2); AUTH-1; D9. | `inicio/page`, `confirmaciones`, `disponibilidad`, `ensayos`, `notifications/model`, `feedback/*`, `auth-form`, `calendar/ics` | No | CONF-1 con fila `unavailable`; `?ensayo=` con mensaje; claves únicas; bandeja con tipo desconocido; ICS con `;` (corregir `tests/ics.test.ts:43`); login con contraseña de 8 caracteres | M | T0, D2 | Bajo |
| **T8 · Primera impresión y pulido** | PEND 9 a 12, R-23, «Menores» (historial, instalar, campana, notas, homónimos, bajas del informe), COMP-4, 6, 7, 8, MC-5, 6, 12. | Por pantalla | Probablemente no; COMP-8 sí si se fotografían nombres | Una por pedido | M–L | P1 | Bajo |
| **T9 · Errores que salen como 500** | CRONO-1, 2, 3, 6, 7, 14; MC-3, MC-13; AUTH-2, 4, 5, 6; ADM-10; COMP-9. | `cronograma/*`, `cobertura/*`, `lib/auth`, `proxy` (coordinar con T6) | No | Una por ruta | M | T6 si toca `proxy.ts` | Bajo |
| **T10 · Rendimiento** | ADM-4, 5, 8, 14; CONF-10, 11; CRONO-9, 10, 13; MC-7 a 10; AUTH-8. | Páginas de servidor | MC-10 tal vez (`p_ids`) | Medir antes y después con datos reales | M | Datos reales | Bajo |
| **T11 · CSS gradual** | ESTILOS-2 a 7, 10, 11; C-1; ESTILOS-8 fuera del editor. | `globals.css` por secciones | No | `design-tokens.test.ts` más capturas | M | P2 | Medio |
| **T12 · Deuda de base y pruebas** | DB-2, 4, 6, 7, 8; TEST-1; SCR-1, 2; PEND §4; ADM-7, 11, 13; CRONO-8, 11, 12; AUTH-9 a 12. | Migraciones y `tests/integration` | Sí | Contratos | L | — | Medio |

Las simplificaciones sueltas (EDIT-10 a 12, CONF-12, 13, 15, MC-11, 14, COMP-12) solo se hacen de paso cuando la tanda ya toca ese archivo.

## D. Paralelización y orden

**En serie:** primero T0. T3 antes de T2 (tocan el mismo archivo).

**En paralelo tras T0**, en sesiones con rama y carpeta propias:

| Sesión | Tandas | Archivos exclusivos |
| --- | --- | --- |
| A | T3, luego T2 | editor, `lib/editor`, `saveMeeting`, sección del editor en `globals.css` |
| B | T4 | `components/live`, `lib/live`, `en-vivo/`, migraciones `202612021…` |
| C | T5 | `administracion/*`, `lib/area-roles`, migraciones `202612031…` |
| D | T6 | `lib/offline`, `sw.js`, `offline-reader.js`, `proxy.ts`, `auth/actions.ts` |
| E | T1, luego T7 | `confirm-form`, diálogos, catálogos y notas; luego `inicio`, `confirmaciones`, avisos, feedback, `auth-form` |

**Choques:** STATUS y PENDIENTES (cada rama agrega su sección y no edita las ajenas; se reconcilian en `integ/beta`); `globals.css` (A edita solo el editor, B solo el vivo); T4 y T5 (si VIVO-1 necesita un predicado compartido de «es Responsable», T4 crea uno privado y no edita el compartido).

**Camino crítico:** T0 → T4 (L, 5 tramos) → integración en `integ/beta` → `verify --e2e-auth`, `test:rls`, `test:concurrency` → `db dump` → migraciones a producción → ensayo general → invitar. T2 es el segundo más largo.

**Orden:** T0; T1, T3, T4-a, T5-a y T6 en paralelo; T2, T4-b/c, T5-b y T7; integración y P1; prueba con gente; T4-d/e, T5-c y CRONO-5 hasta P2; después T8 a T12.

## E. Plan de verificación

**Automático:** `npm run verify` en cada rama; `npm run test:rls` en T4 y T5; `npm run test:concurrency` en T4 y T5-b; `npm run verify -- --e2e-auth` al integrar. Pruebas nuevas clave: paridad de candidatos del vivo, autosave vs publicar y vs hoja de edición, ConfirmForm sin hidratar, ficha con equipo archivado, copia offline con `put` que falla, vivo con `setOffline`. Antes de declarar P1, repetir dos veces los intermitentes (`swaps.spec`, `availability.spec`).

**A mano (Samsung Android y un iPhone):** arrastre táctil; teclado que no se cierra al editar (EDIT-7); ancho de 360 px; vivo con modo avión 30 s en quien controla; teléfono de quien controla apagado más de 60 s para que el suplente acepte; TalkBack en Inicio y vivo; letra grande y rotación reales.

**Con personas** (hoja `informes/pasada-android-E11-tareas.md`): primero **T2** («No puedo») con 2 o 3 Integrantes, uno poco habituado a la tecnología; luego **T3** (cargar canción) con la Responsable de Música real; T1 y T5 dentro del ensayo general; T4 al final. Criterio: terminan en menos de 2 minutos y puntúan 4 de 5 o más; si no, se abre un pendiente con su origen.

**Ensayo general de un domingo** (primero local, luego producción con «[Prueba]»):
1. Sábado: crear la reunión desde una plantilla, asignar ~8 personas en 4 equipos y publicar; los voluntarios confirman; uno dice «No puedo» y se reemplaza desde `/puestos`.
2. Domingo: quien controla en un celular, un suplente designado, la vista escenario en una tableta y una persona de cada área mirando.
3. Avanzar 3 actividades, cortar el wifi a quien controla en la 3.ª, ceder el control, interrumpir y reanudar, cerrar.
4. A los 10 minutos responder el feedback y revisar historial y Resumen.

Criterios: ninguna acción se pierde en silencio; los dispositivos no difieren más de 2 s; ningún aviso rojo queda fijo; «Cerró <nombre>» visible; cero «No pudimos cargar esta página».

**Preparación con gente:**
- *Datos:* reuniones ficticias «[Prueba] …» cargadas por la interfaz en la organización real (D3). Los scripts de semilla solo corren contra la base local. Personas: solo los probadores, sin contactos, cumpleaños ni notas reales.
- *A quién:* propietario (Administración), un Responsable de Programa, Responsables de Música y de Multimedia o Sonido, y 3 a 5 Integrantes; al menos uno con iPhone.
- *Qué se les pide:* tareas T1 a T5 y dos semanas de uso con dos ensayos.
- *Feedback:* «Enviar una observación» y el feedback a los 10 min (D8), más la hoja de registro.
- *Volver atrás:* código promoviendo en Vercel el despliegue anterior; migraciones aditivas compatibles con el código anterior; `supabase db dump --linked --data-only` antes de aplicar (sin PITR en Free); `select cron.unschedule('crono-unidos-notice-expiry')` como primer freno si fallan los avisos; cancelar las reuniones «[Prueba]» al terminar.

**Chequeos de producción** (los de solo lectura o de panel necesitan el «sí» del propietario): plantillas con `token_hash`; Site URL y redirecciones con `/crono`; SMTP de Auth y límite de correos; `supabase db push --include-all --dry-run`, luego real, luego `migration list --linked`; que existan las funciones de `20261126100000` y `20261129100000` (DB-9); en `cron.job` el despacho de feedback y `crono-unidos-notice-expiry`; `get_advisors` de seguridad; estado de Google (D7) y duración de sesiones (D4); ningún secreto en variables `NEXT_PUBLIC_*`.

**Limpieza local:** `node scripts/fixtures/pasada-android.mjs --limpiar`; `git checkout -- supabase/config.toml tsconfig.json`; quitar `adb reverse/forward` y las dos apps del teléfono; apagar el simulador; volver el tema del teléfono a «Seguir sistema».

## F. Riesgos del plan y qué NO hacer

- No encolar ni repetir acciones del vivo sin red (DECISIONS, Sprint 4): solo avisar, re-sincronizar y dejar reintentar a mano.
- No reescribir `globals.css` de golpe ni partirlo antes de P2.
- No tocar los Supabase de caja-chica ni docu-media-us; Preview usa la base de Producción: nada de fixtures de «preview» contra ella (SCR-1).
- No editar migraciones versionadas; timestamps mayores a `20261201090000`; cuerpos de funciones desde `pg_get_functiondef` actual (DB-2: 13 casos de parches revertibles).
- No crear el índice de Responsable único sin contar antes los duplicados en producción.
- No arreglar «inferencias» sin reproducirlas con una prueba que falle (EDIT-7, EDIT-8, COMP-2, ADM-2, DB-7).
- No refactorizar el editor ni el vivo enteros antes de las pruebas del tramo a.
- No usar `supabase db reset` sin permiso ni correr el ensayo de RUNBOOK §10 contra datos que se quieran conservar.
- No activar el correo de feedback ni Google sin probarlos; no ampliar el alcance antes de P1.
- *Riesgos:* las sesiones en paralelo chocan en STATUS y PENDIENTES; D1 y D2 sin respuesta frenan T5 y T7 (pedirlas el día 1); el rendimiento con volumen real es desconocido (medir la primera semana antes de T10); el propietario es el único que aplica a producción: agendar ventanas sin reunión.

## G. Contradicciones y desactualizaciones para limpiar

**Limpiado el 15/11/2026** (rama `fix/t1-confirmar-sin-js`): 1 (sección duplicada de PENDIENTES), 3, 4, 6, 7, 8, 12 y la referencia a D1. Quedan 2, 5, 9, 10, 11, 13, 14, 15 y 16.

1. PENDIENTES.md tiene dos veces «Defectos del recorrido en navegador (13/11/2026)» (líneas 285–337 y 349–400); según STATUS, R-1 a R-25 están corregidos salvo R-23. Dejar una copia.
2. Los «Resueltos» de la pasada y la migración `20261201090000` («ya aplicada») están solo en la rama `fix/pasada-android-urgentes`, que no está en `main`: aclarar que se aplicó solo en local.
3. PEND 6 «confirmar si interrumpir y reanudar existe»: existe. Cerrar.
4. «Para decidir: reemplazo tras No disponible»: el flujo existe; pasarlo a tarea de T7.
5. PEND 5, pruebas RLS del directorio: ya existen en `tests/integration/person-private-data.test.ts` y `collaborator-people-directory.test.ts`; falta solo el caso con «ver personas» encendido.
6. M5 y PEND 4 dicen que «los datos de Personas quedan en el dispositivo»: la copia filtra y no los incluye; solo queda la búsqueda del directorio en `sessionStorage`, que se borra al salir. Reescribir.
7. STATUS.md:114 y :119 («no aplicadas», «sin aplicar») contradicen :17 (273 aplicadas); los encabezados «rama local, sin push» de los `fix/*` ya se fusionaron por el PR #183.
8. PENDIENTES de E19, «marcador `|||||||` en STATUS»: ya no está. Cerrar.
9. PENDIENTES §4, «activar protección contra contraseñas filtradas»: DECISIONS del 03/11 dice que no está en el plan Free y que se usa el chequeo propio con Pwned Passwords. Cerrar o reformular.
10. Quién lee el feedback: PRD §11 («SOLO administradores»), AGENTS.md:17 y DECISIONS E20 (autora, Administración y mencionados) y la pantalla (MC-2) no coinciden. Actualizar PRD y resolver D2.
11. PENDIENTES E17 T3 dice que «dos nombramientos simultáneos fallan por unicidad»: la unicidad es solo sobre propuestas pendientes, no sobre `area_roles` (DB-1). Corregir.
12. DECISIONS E16, «si el aumento directo de P3 alcanza al editor de Administración»: lo respondió la precisión del 14/11. Cerrar.
13. PEND 7 está `[x]` pero contiene una decisión abierta (2 Responsables), duplicada en «Para decidir». Dejarla solo ahí.
14. PENDIENTES §4 «el runner E2E ignora specs» (corregido en E14) y E16 (d) «E2E de invitaciones sin correr» (se corrió, E2E-2): cerrar.
15. Duplicados: «Arrastrar salta» y «Canciones: sugerencias» (14/11) repiten los puntos 8 y 12; «E15 T9, la cuenta regresiva no corre sola» es VIVO-9. Unificar.
16. DB-9: las dos ediciones de migraciones son anteriores a su fusión y a la aplicación en producción; probablemente no es un defecto. Confirmar con el chequeo de §E y cerrar.

## Primeros 5 pasos concretos

1. **T0:** `rls-reviewer` sobre `20261201090000` y actualizar STATUS; test real de `ConfirmForm`; restaurar `supabase/config.toml` y `tsconfig.json`; fusionar `fix/pasada-android-urgentes`; con el «sí» del propietario, `db push --include-all --dry-run` y luego aplicar.
2. **Pedir al propietario D1, D2, D3, D4 y D7** y hacer los chequeos de panel (plantillas con `token_hash`, SMTP, sesiones, Google).
3. **Limpiar los documentos** según §G en un commit de solo docs, para que las sesiones paralelas partan de PENDIENTES sin duplicados.
4. **Abrir en paralelo** T3 (una línea de CSS y su prueba), T1 (confirmar sin JS) y T4-a (vivo: errores junto al botón y «no se envió» sin cola).
5. **Abrir T5-a** (ADM-1, la ficha que borra cargos) y **T6** (copia en una transacción y revocación en `proxy`); reservar los rangos de timestamps de migraciones por tanda.

Archivos críticos: `src/components/live/live-console.tsx`, `src/components/editor/meeting-editor.tsx`, `src/components/confirm-form.tsx`, `src/app/(interno)/administracion/personas/[userId]/page.tsx`, `src/lib/offline/store.ts`, `docs/PENDIENTES.md`.
