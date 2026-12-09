# Rediseño: qué quedó hecho y qué sigue pendiente

> Actualizado el 03/11/2026. Antes se llamaba `ULTIMO-ULTIMO-ULTIMO.md` (corte del 01/11, cuando solo la fase 1 estaba en `main`). Hoy las fases 1 a 5 están en `main`.
> Fuente funcional: [HANDOFF del rediseño](../redisenio-2026-10/HANDOFF.md) (plan en la sección 6, textos en la 7, verificación en la 8). Estado general y pendientes vigentes: [STATUS.md](../STATUS.md); este documento conserva el detalle de lo que falta del rediseño.
> Fecha objetivo del uso real: alrededor del **9 de noviembre de 2026**.

## 1. Lo que ya está hecho

### Fase 1 · Acceso y roles

| PR | Qué | Dónde |
| --- | --- | --- |
| 1.1 | Sin sesión: marca e «Ingresar», sin menú. Pendiente sin navegación interna. | [#53](https://github.com/damianjure/cronounidos/pull/53), en `main` |
| 1.2 | Pantalla única «No tenés acceso a esto» en Administración, Reportes, Diagnóstico, Feedback admin, En vivo y editor. | [#55–#58](https://github.com/damianjure/cronounidos/pull/55), en `main` |
| 1.3 | Pantalla pendiente nueva; la organización sale de `ACCESS_REQUEST_ORG_SLUG` en el servidor. Revisión nativa aprobada. | [#59](https://github.com/damianjure/cronounidos/pull/59), en `main` y desplegado |
| 1.4 | «Vincularme» para admin sin persona; «Pedir vínculo» para los demás por WhatsApp, sin destinatario ni registro en la app. | [#62](https://github.com/damianjure/cronounidos/pull/62), en `main` (`de8e6b2`) |
| 1.5 | «Crono» → «Cronograma»; menú corto para Integrante; «En vivo» para cualquier miembro aprobado el día de una reunión publicada. Sin cambiar permisos. | [#63](https://github.com/damianjure/cronounidos/pull/63), en `main` (`7fbff2f`) |
| 1.6 | Mensaje específico «Sin conexión. Revisá tu internet.»; el tercero («otra organización») no se distingue del `Forbidden` por permisos/reunión inexistente y no se implementó. | [#64](https://github.com/damianjure/cronounidos/pull/64), en `main` (`2fc1464`) |

Además, fuera del plan original: [#65](https://github.com/damianjure/cronounidos/pull/65) reparó la suite E2E autenticada (espera de hidratación, un remonte del shell al resolver la navegación y un grupo de radios compartido en la agenda; los dos últimos eran fallos reales de producto); el menú y el servidor eligen la misma organización, matriz de navegación por rol, copia offline cargada en paralelo y `STATUS.md` separado del historial ([#60](https://github.com/damianjure/cronounidos/pull/60)).

### Fases 2 a 5 y lo posterior

| Qué | Dónde |
| --- | --- |
| Fases 2 a 5 del plan (pantallas diarias, edición y administración, modo en vivo, resto de las pantallas) | [#66](https://github.com/damianjure/cronounidos/pull/66) (89 commits, 02/11) |
| Densidad móvil A1–A3d | [#96](https://github.com/damianjure/cronounidos/pull/96)–[#101](https://github.com/damianjure/cronounidos/pull/101) |
| Wireframes de alta fidelidad y paleta «Papel y tinta» | [#102](https://github.com/damianjure/cronounidos/pull/102) |

El detalle de cada pantalla está en el [historial](../STATUS-HISTORIAL.md). Los PR 3.1b, 3.4, 4.1 y 4.2 estaban marcados ⚠ (revisión de otra persona antes del merge) y entraron con #66 sin reviews registrados.

## 2. Lo que queda del plan

### Fase 6 · Datos de prueba (no es código; la hace el dueño)

Borrar en el Supabase real solo lo autorizado: «Prueba técnica de correo» (16 y 19 de octubre), la persona «da ia juuu» y la cuenta «Prueba Preview». Antes, lista exacta con identificadores y copia de lo que sale. Los datos «DEMO» no se tocan.

### Fase 7 · Identidad visual

Resuelta de otra manera: el dueño eligió la paleta «Papel y tinta», ya en `src/app/tokens.css` (#102), en lugar de migrar a la azul del PDF. Falta su revisión visual completa de todas las pantallas y el e2e en navegador.

## 3. Pendientes que no son PR del plan

**Decisiones del dueño abiertas / bloqueos**

- **PR 1.6, tercera causa:** el texto «Esta reunión es de otra organización.» no se puede implementar sin cambiar el backend: `get_live_snapshot` responde `Forbidden` tanto si la reunión no existe, pertenece a otra organización o no hay permiso. Distinguirlo requeriría una migración/contrato nuevo y podría revelar la existencia de una reunión privada. Hoy se mantiene el mensaje de permiso. Decidir si ese comportamiento es aceptable o si se autoriza discutir otro diseño seguro; no crear migración sin autorización.
- **PR 1.5, interpretación del menú:** el handoff es ambiguo; se implementó Integrante (Colabora / Solo ve) sin Cronograma, Confirmaciones ni Pedidos; Responsable, Consulta, Producción y Admin conservan sus menús salvo el nombre. La barra inferior usa el label completo «Cronograma»; no se verificó visualmente a 375 px. Confirmar la interpretación y revisar ese ancho.

**Del dueño**

- Agregar `ACCESS_REQUEST_ORG_SLUG=unidos-demo` a `.env.example` (el guardia del agente bloquea esos archivos).
- Probar la pantalla pendiente con una cuenta pendiente real, y la pasada manual por rol (Consulta, Colabora, Producción) que quedó diferida desde PR 1.2.
- Decidir el nombre definitivo de «Integrante», que el handoff deja como provisorio.

**Técnicos** (sin verificar si siguen vigentes)

- Hallazgos menores que dejó la revisión de #64 y #65: el regex de `src/lib/live/errors.ts` es demasiado amplio («network» y «timed out» también coinciden con errores del servidor); `disponibilidad/page.tsx` ignora `directory.error` y no filtra personas ya vinculadas; `linkOwnPerson` reusa la clave de error `permiso`; el helper `tests/helpers/local-browser.ts` traga en silencio su timeout de 10 s.
- Aviso no bloqueante de la revisión de #59 (R2-001): `src/lib/auth.ts` y `primaryMembership` repiten la regla de qué organización elegir; conviene que el servidor también use `primaryMembership`.
- `meeting-editor.tsx` (1906 líneas) y `live-console.tsx` (1093) siguen sin extraerse: los PR 3.1a/3.1b y 4.x que lo preveían se fusionaron sin hacerlo.
- La agenda pública `/crono/` tardó 8,4 s en responder justo después del deploy del 01/11; comprobar si se repite.
- GitHub Actions está apagado desde el 03/11/2026: ver [DECISIONS](../DECISIONS.md#github-actions-apagado--03112026). La verificación es local.

**Lo que nadie verificó todavía** (sección 9 del handoff)

- «Ceder a», «Cerrar reunión» y el aviso de feedback posterior en el modo en vivo.
- Los atajos «Estirar 2 min» y «Cortar ya».
- El calendario de Disponibilidad con una persona vinculada, y el detalle de una persona y de un repertorio.
- La vista escenario en un monitor o proyector real, legible a 3 m.
- La PWA en un dispositivo físico.
- Mi área, Administración, Reportes, Personas y Pedidos con los roles «Solo ve» y «Colabora».
