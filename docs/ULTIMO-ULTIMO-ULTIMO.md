# Rediseño: qué queda del handoff y qué está pendiente

> Corte del 01/11/2026. Fases 1.1–1.3 están en `main` (`9ff56ce`). La fase 1.4–1.6 está publicada en tres PRs borrador (#62–#64), todavía **sin merge** porque el check E2E autenticado está rojo también en el `main` previo.
> Fuente funcional: [HANDOFF del rediseño](redisenio-2026-10/HANDOFF.md) (plan en la sección 6, textos en la 7, verificación en la 8). Estado general: [STATUS.md](STATUS.md). Este documento concentra el estado de la fase 1, CI y los pendientes para retomar.
> Fecha objetivo del uso real: alrededor del **9 de noviembre de 2026**. Si no alcanza el tiempo, queda afuera la fase 7 y los PR más chicos de la fase 5.

## 1. Lo que ya está hecho

| PR | Qué | Dónde |
| --- | --- | --- |
| 1.1 | Sin sesión: marca e «Ingresar», sin menú. Pendiente sin navegación interna. | [#53](https://github.com/damianjure/cronounidos/pull/53), en `main` |
| 1.2 | Pantalla única «No tenés acceso a esto» en Administración, Reportes, Diagnóstico, Feedback admin, En vivo y editor. | [#55–#58](https://github.com/damianjure/cronounidos/pull/55), en `main` |
| 1.3 | Pantalla pendiente nueva; la organización sale de `ACCESS_REQUEST_ORG_SLUG` en el servidor. Revisión nativa aprobada. | [#59](https://github.com/damianjure/cronounidos/pull/59), en `main` y desplegado |
| 1.4 | «Vincularme» para admin sin persona; «Pedir vínculo» para los demás por WhatsApp, sin destinatario ni registro en la app. | [PR #62](https://github.com/damianjure/cronounidos/pull/62), borrador; rama `feat/redesign-phase-1-4`, base `main` |
| 1.5 | «Crono» → «Cronograma»; menú corto para Integrante; «En vivo» para cualquier miembro aprobado el día de una reunión publicada. Sin cambiar permisos. | [PR #63](https://github.com/damianjure/cronounidos/pull/63), borrador; rama `feat/redesign-phase-1-5`, base `feat/redesign-phase-1-4` |
| 1.6 | Mensaje específico «Sin conexión. Revisá tu internet.»; el tercero («otra organización») no se distingue del `Forbidden` por permisos/reunión inexistente y no se implementó. | [PR #64](https://github.com/damianjure/cronounidos/pull/64), borrador; rama `feat/redesign-phase-1`, base `feat/redesign-phase-1-5` |

Además, fuera del plan original: el menú y el servidor eligen la misma organización, matriz de navegación por rol, copia offline cargada en paralelo y `STATUS.md` separado del historial ([#60](https://github.com/damianjure/cronounidos/pull/60)).

## 2. Lo que queda del handoff

Orden del plan: **1 → (4.1 y 4.2 en paralelo con 2) → 3 → 4.3 y 4.4 → 5 → 6 → 7.** Tamaños: S chico, M normal, L grande (conviene partirlo). Los PR marcados con ⚠ llevan revisión de otra persona antes del merge.

### Fase 1 · Acceso y roles — implementación lista, integración bloqueada por CI

- **Ramas y PRs:** `feat/redesign-phase-1-4` → [#62](https://github.com/damianjure/cronounidos/pull/62) → `feat/redesign-phase-1-5` → [#63](https://github.com/damianjure/cronounidos/pull/63) → `feat/redesign-phase-1` → [#64](https://github.com/damianjure/cronounidos/pull/64). Estrategia: apilados directamente sobre `main`; tres cortes de 270, 314 y 221 líneas. Los tres PRs están en borrador; sin merge.
- **Issue enlazado:** [#61](https://github.com/damianjure/cronounidos/issues/61), abierto con `status:approved`; PRs #62 y #63 usan `Refs #61`; #64 lo cierra al merge.
- **Commits:** `e0cb2a1` (1.4), `f33fbe1` (1.5), `f8852a2` (1.6), `d26be3d` (documentación antes de esta actualización).
- **Verificación local:** `npm run check` pasó: 155 archivos / 1245 pruebas. `npm run test:rls` pasó: 42 archivos / 451 pruebas. Los checks focalizados también pasaron; cada cambio tuvo una ejecución RED primero.
- **CI de GitHub:** `foundation` y Vercel pasan en los tres PRs; el check requerido `authenticated-local` falla en los tres. Conteo: #62 = 43 casos fallidos, #63 = 41, #64 = 40; el `main` previo (9ff56ce) ya fallaba 40. Casos compartidos con ese baseline: 38, 36 y 37 respectivamente. El root cause no está confirmado; algunas fallas son distintas entre baseline y PR, así que el solapamiento no prueba que no haya regresiones.
- La suite autenticada corre serial (`workers: 1`, `fullyParallel: false`) con una organización fixture global `crono-e2e` y setup/cleanup globales. No hay evidencia suficiente para atribuirlo a una carrera por paralelismo.
- **Política:** [CONTRIBUTING.md](../CONTRIBUTING.md) indica que no se hace merge con CI rojo. Por eso los PRs siguen en borrador. No forzar merge ni usar bypass de checks.
- **Revisión nativa:** `assess` clasificó el candidato como medium y `reviewDue=false` (`under_budget`); no se inició review nativa.

### Fase 2 · Pantallas de uso diario

| PR | Pantalla |
| --- | --- |
| 2.1 (M) | Agenda pública: tarjeta de la próxima reunión y lista «Después». |
| 2.2 (M) | Inicio del admin: barra «0 de 6», «Falta resolver», áreas como chips. |
| 2.3 (M) | Cronograma: «+ Nueva reunión» arriba, menú «⋯», filtros en una línea. |
| 2.4 (S) | Ingreso: «Entrá a tu equipo», Google arriba, sin asteriscos. |
| 2.5 (M) | Confirmaciones: pestañas por reunión, una fila por persona, lo masivo en «⋯». |

### Fase 3 · Edición y administración

| PR | Pantalla |
| --- | --- |
| 3.1a (M) | Editor, encabezado: pestañas, un solo «Publicar», datos en una tarjeta. |
| 3.1b (L) ⚠ | Editor, detalle: hoja con pestañas. Sin tocar la lógica de guardado ni de versiones. |
| 3.2 (M) | Puestos y Participantes: barra de cobertura, un puesto por tarjeta. |
| 3.3 (M) | Mi área: dos selectores; «Solo ve» y «Colabora» se muestran como «Integrante» (sin cambiar los valores de la base). |
| 3.4 (L) ⚠ | Administración: pestañas, «Editar acceso», permisos finos plegados. Probar que no se pueda quitar al último admin. |

### Fase 4 · Modo en vivo

| PR | Cambio |
| --- | --- |
| 4.1 (M) ⚠ | Tiempo **restante** en grande; verde, naranja y rojo siempre con texto; desvío legible («En hora», «+3 min tarde»). |
| 4.2 (M) ⚠ | Vista escenario: botón «Controles ⌃» que arranca cerrado, para que un toque accidental no cierre la actividad. |
| 4.3 (M) | Consola en dos columnas; pastilla «Solo ver». |
| 4.4 (S) | Mensaje al escenario más grande. Antes, averiguar si «Estirar 2 min» y «Cortar ya» cambian el tiempo o solo muestran texto. |

### Fase 5 · El resto de las pantallas

Pueden agruparse de a dos o tres por PR mientras no pasen de unas 400 líneas.

| PR | Pantallas |
| --- | --- |
| 5.1 (M) | Biblioteca de canciones. |
| 5.2 (M) | Calendario. |
| 5.3 (S) | Configuración. |
| 5.4 (M) | Pedidos, Repertorio, Feedback. |
| 5.5 (M) | Reportes, Diagnóstico, Matriz de cobertura. |
| 5.6 (M) | Más, 404, Nueva reunión, Tipos y plantillas. |
| 5.7 (S) | Textos repetidos. |

### Fase 6 · Datos de prueba (no es código; la hace el dueño)

Borrar en el Supabase real solo lo autorizado: «Prueba técnica de correo» (16 y 19 de octubre), la persona «da ia juuu» y la cuenta «Prueba Preview». Antes, lista exacta con identificadores y copia de lo que sale. Los datos «DEMO» no se tocan.

### Fase 7 · Identidad visual (si queda tiempo)

Migrar `tokens.css` a la paleta azul del PDF de `DESIGN.md`, con auditoría de contraste previa.

## 3. Pendientes que no son PR del plan

**Decisiones del dueño abiertas / bloqueos**

- **CI y alcance:** ¿autorizar ampliar el trabajo para diagnosticar y reparar el conjunto amplio de E2E autenticados que ya falla en `main`? La comparación prueba que el baseline también está rojo, pero no identifica la causa raíz; las fallas únicas de cada PR también deben descartarse como regresiones. Sin checks requeridos verdes, no se mergea.
- **PR 1.6, tercera causa:** el texto «Esta reunión es de otra organización.» no se puede implementar sin cambiar el backend: `get_live_snapshot` responde `Forbidden` tanto si la reunión no existe, pertenece a otra organización o no hay permiso. Distinguirlo requeriría una migración/contrato nuevo y podría revelar la existencia de una reunión privada. Hoy se mantiene el mensaje de permiso. Decidir si ese comportamiento es aceptable o si se autoriza discutir otro diseño seguro; no crear migración sin autorización.
- **PR 1.5, interpretación del menú:** el handoff es ambiguo; se implementó Integrante (Colabora / Solo ve) sin Cronograma, Confirmaciones ni Pedidos; Responsable, Consulta, Producción y Admin conservan sus menús salvo el nombre. La barra inferior usa el label completo «Cronograma»; no se verificó visualmente a 375 px. Confirmar la interpretación y revisar ese ancho.

**Del dueño**

- Agregar `ACCESS_REQUEST_ORG_SLUG=unidos-demo` a `.env.example` (el guardia del agente bloquea esos archivos).
- Probar la pantalla pendiente con una cuenta pendiente real, y la pasada manual por rol (Consulta, Colabora, Producción) que quedó diferida desde PR 1.2.
- Decidir el nombre definitivo de «Integrante», que el handoff deja como provisorio.

**Técnicos**

- La suite E2E `authenticated-local` sigue sin pasar completa; ya fallaba en `main` antes del rediseño. Todos los PRs de fase 1 continúan bloqueados por este check rojo. Próxima vía: con autorización de ampliar alcance, reproducir en `main` el primer fallo, agrupar casos por causa raíz (fixtures/configuración, selectores/expectativas obsoletas o fallos reales de producto), arreglar y fijar una causa por vez, correr la suite completa y después reevaluar los PRs. No actualizar tests para hacerlos pasar si eso reduce verificaciones de permisos o privacidad.
- Aviso no bloqueante de la revisión de #59 (R2-001): `src/lib/auth.ts` y `primaryMembership` repiten la regla de qué organización elegir; conviene que el servidor también use `primaryMembership`.
- Separar partes de `meeting-editor.tsx` dentro de 3.1a/3.1b y de `live-console.tsx` dentro de 4.x, con pruebas que fijen el comportamiento antes de mover código.
- La agenda pública `/crono/` tardó 8,4 s en responder justo después del deploy del 01/11; comprobar si se repite.

**Lo que nadie verificó todavía** (sección 9 del handoff)

- «Ceder a», «Cerrar reunión» y el aviso de feedback posterior en el modo en vivo.
- Los atajos «Estirar 2 min» y «Cortar ya».
- El calendario de Disponibilidad con una persona vinculada, y el detalle de una persona y de un repertorio.
- La vista escenario en un monitor o proyector real, legible a 3 m.
- La PWA en un dispositivo físico.
- Mi área, Administración, Reportes, Personas y Pedidos con los roles «Solo ve» y «Colabora».
