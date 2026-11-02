# Rediseño: qué queda del handoff y qué está pendiente

> Corte del 01/11/2026. La fase 1 completa (1.1–1.6) está en `main` (`2fc1464`). El check requerido `authenticated-local` volvió a verde en `main` (primera vez desde #21) tras [#65](https://github.com/damianjure/cronounidos/pull/65); #62–#64 se fusionaron con CI verde.
> Fuente funcional: [HANDOFF del rediseño](redisenio-2026-10/HANDOFF.md) (plan en la sección 6, textos en la 7, verificación en la 8). Estado general: [STATUS.md](STATUS.md). Este documento concentra lo que queda del rediseño y los pendientes para retomar.
> Fecha objetivo del uso real: alrededor del **9 de noviembre de 2026**. Si no alcanza el tiempo, queda afuera la fase 7 y los PR más chicos de la fase 5.

## 1. Lo que ya está hecho

| PR | Qué | Dónde |
| --- | --- | --- |
| 1.1 | Sin sesión: marca e «Ingresar», sin menú. Pendiente sin navegación interna. | [#53](https://github.com/damianjure/cronounidos/pull/53), en `main` |
| 1.2 | Pantalla única «No tenés acceso a esto» en Administración, Reportes, Diagnóstico, Feedback admin, En vivo y editor. | [#55–#58](https://github.com/damianjure/cronounidos/pull/55), en `main` |
| 1.3 | Pantalla pendiente nueva; la organización sale de `ACCESS_REQUEST_ORG_SLUG` en el servidor. Revisión nativa aprobada. | [#59](https://github.com/damianjure/cronounidos/pull/59), en `main` y desplegado |
| 1.4 | «Vincularme» para admin sin persona; «Pedir vínculo» para los demás por WhatsApp, sin destinatario ni registro en la app. | [#62](https://github.com/damianjure/cronounidos/pull/62), en `main` (`de8e6b2`) |
| 1.5 | «Crono» → «Cronograma»; menú corto para Integrante; «En vivo» para cualquier miembro aprobado el día de una reunión publicada. Sin cambiar permisos. | [#63](https://github.com/damianjure/cronounidos/pull/63), en `main` (`7fbff2f`) |
| 1.6 | Mensaje específico «Sin conexión. Revisá tu internet.»; el tercero («otra organización») no se distingue del `Forbidden` por permisos/reunión inexistente y no se implementó. | [#64](https://github.com/damianjure/cronounidos/pull/64), en `main` (`2fc1464`) |

Además, fuera del plan original: [#65](https://github.com/damianjure/cronounidos/pull/65) reparó la suite E2E autenticada (espera de hidratación, un remonte del shell al resolver la navegación y un grupo de radios compartido en la agenda; los dos últimos eran fallos reales de producto); el menú y el servidor eligen la misma organización, matriz de navegación por rol, copia offline cargada en paralelo y `STATUS.md` separado del historial ([#60](https://github.com/damianjure/cronounidos/pull/60)).

## 2. Lo que queda del handoff

Orden del plan: **1 → (4.1 y 4.2 en paralelo con 2) → 3 → 4.3 y 4.4 → 5 → 6 → 7.** Tamaños: S chico, M normal, L grande (conviene partirlo). Los PR marcados con ⚠ llevan revisión de otra persona antes del merge.

### Fase 1 · Acceso y roles — completa, en `main`

- **PRs:** #62 (1.4) → #63 (1.5) → #64 (1.6), fusionados en ese orden sobre `main` tras #65. CI en verde en `main` (`2fc1464`).
- **Issue enlazado:** [#61](https://github.com/damianjure/cronounidos/issues/61).
- **Pendiente de la fase:** las decisiones del dueño de la sección 3 (tercera causa de 1.6, interpretación del menú de 1.5, nombre de «Integrante») y la verificación manual por rol.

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

- **PR 1.6, tercera causa:** el texto «Esta reunión es de otra organización.» no se puede implementar sin cambiar el backend: `get_live_snapshot` responde `Forbidden` tanto si la reunión no existe, pertenece a otra organización o no hay permiso. Distinguirlo requeriría una migración/contrato nuevo y podría revelar la existencia de una reunión privada. Hoy se mantiene el mensaje de permiso. Decidir si ese comportamiento es aceptable o si se autoriza discutir otro diseño seguro; no crear migración sin autorización.
- **PR 1.5, interpretación del menú:** el handoff es ambiguo; se implementó Integrante (Colabora / Solo ve) sin Cronograma, Confirmaciones ni Pedidos; Responsable, Consulta, Producción y Admin conservan sus menús salvo el nombre. La barra inferior usa el label completo «Cronograma»; no se verificó visualmente a 375 px. Confirmar la interpretación y revisar ese ancho.

**Del dueño**

- Agregar `ACCESS_REQUEST_ORG_SLUG=unidos-demo` a `.env.example` (el guardia del agente bloquea esos archivos).
- Probar la pantalla pendiente con una cuenta pendiente real, y la pasada manual por rol (Consulta, Colabora, Producción) que quedó diferida desde PR 1.2.
- Decidir el nombre definitivo de «Integrante», que el handoff deja como provisorio.

**Técnicos**

- La suite E2E `authenticated-local` ya pasa completa en `main`. Hallazgos menores que dejó la revisión de #64 y #65: el regex de `src/lib/live/errors.ts` es demasiado amplio («network» y «timed out» también coinciden con errores del servidor); `disponibilidad/page.tsx` ignora `directory.error` y no filtra personas ya vinculadas; `linkOwnPerson` reusa la clave de error `permiso`; el helper `tests/helpers/local-browser.ts` traga en silencio su timeout de 10 s.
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
