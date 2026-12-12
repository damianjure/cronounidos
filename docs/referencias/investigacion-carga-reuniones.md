# Cómo cargan una reunión Planning Center, OnStage y Tecnoiglesia

Consultado el 12/12/2026. Inspiración para las etapas 1 a 4 del plan «armar la reunión con menos toques» (`docs/PLAN-ARMAR-REUNION.md`). No cambia decisiones ni código.

**Cómo leerlo**
- **Leído:** páginas abiertas mediante un agente de lectura; los datos salen de su informe, no de una captura propia.
- **Visto:** transcripción automática de un video, leída directamente.
- **No dice:** la fuente consultada no lo explica. No significa que la app no lo haga.
- No se creó ninguna cuenta ni se probó ninguna app. Los «pasos» son los numerados por la fuente, no toques medidos.

**Nombres**
- **Tecnoiglesia One / «TI One»** es el nombre actual de Tecnoiglesia (misma ficha de App Store, id 1145127113). No se encontró un producto «Tecnologlesia One» aparte. Ya constaba en `docs/investigacion/crono-us/05-…`.
- **OnStage** es «OnStage: Worship Team Planner», de ONSTAGE S.R.L. (getonstage.app). `onstage.app` es un dominio en venta, sin relación.

## Comparación

| Tema | Planning Center Services | OnStage | Tecnoiglesia One |
|---|---|---|---|
| Primera reunión | Asistente: nombre y frecuencia, primera fecha y hora, equipos opcionales; crea el primer plan | Guía «Set up for Sunday»: propone «Sunday service» el próximo domingo 10:00 (6 pasos) | 4 pantallas: nombre y lugar, fecha y horas, áreas, notas; luego roles y programa |
| Semanal | «Add plan»: cantidad, fecha inicial, plantilla por fecha, «copiar horarios de» | «Desde plantilla»: elegir y poner la fecha (7 pasos) | Duplicar (el video no muestra cómo) |
| Qué trae la plantilla | Orden, notas, puestos necesarios y, opcionalmente, personas | Momentos, personas y recordatorios | Programa predefinido (p. ej. «Culto joven») |
| Editar la plantilla | No cambia los planes ya creados | No dice | No dice |
| Asignar | Elegir puesto y persona; muestra cuándo sirvió por última vez | «Assign someone», elegir, invitar | «Agregar rol» y persona, de a uno |
| Disponibilidad | Bloqueos («no puedo») y conflictos; avisa, no impide | Bloqueos con motivo; aviso «Continue Anyway» | Calendario de disponibilidad en el perfil (ficha de la tienda) |
| Carga automática | Sí («Auto-schedule») | No dice | No dice |
| Cuándo se avisa | Al enviar; antes la persona queda «preparada» | Al publicar | Al agregar el rol (correo) |
| Duplicar | Elige qué incluir: ítems, notas, equipos; cantidad y fecha | Pide nombre y fecha; copia personas y las vuelve a invitar al publicar | Existe; detalle no dice |
| Cambiar la fecha | «Reprogramar» con casilla para volver a pendiente | Botón «Update and Notify Team»; efecto en las respuestas: no dice | No dice |
| Modo en vivo | LIVE recorre el orden y las duraciones; un controlador | Live Mode: las pantallas siguen la canción de quien dirige | No dice |

## Planning Center Services

Todo **leído**; fecha = «última modificación» de cada página de ayuda.

- **Crear** (30/07/2026): Plans → tipo de servicio → «Add plan»: cantidad, «Copy Times From», «Starting On», «Templates» (puede ser distinta por fecha). En móvil: «+», plantilla, cantidad y fecha. [Crear o copiar un plan](https://help.planningcenter.com/en/139399-create-or-copy-a-plan.html)
- **Primer uso** (15/09/2026): el asistente pide nombre y frecuencia, primera fecha y hora y equipos comunes opcionales; crea el primer plan. Las personas se cargan por CSV o de a una. Confirma lo que el plan citaba del blog de 2018. Artículos 142847 y 138432 de la ayuda.
- **Plantillas** (20/08/2026): orden, notas, puestos necesarios y personas opcionales; sin fecha ni hora. Editarlas no toca planes existentes. Importar una en un plan **agrega, no borra**, y no cambia el estado de nadie. [Plantillas](https://help.planningcenter.com/en/139469-set-up-plan-templates.html) · [Importar](https://help.planningcenter.com/en/139470-import-a-template-or-plan.html)
- **Carga automática** (04/11/2026): parte de quienes tienen el puesto; quita bloqueados, ocupados a esa hora, quienes ya rechazaron y quienes llegaron a su límite; ordena por preferencia y por quién hace más que no sirve. Se puede deshacer solo mientras no se salga de la página. Puede correr sola ante un rechazo. [Auto-schedule](https://help.planningcenter.com/en/142881-auto-schedule-your-team.html)
- **Conflictos** (11/11/2026): marcas de color junto a cada persona; «ningún tipo de conflicto impide asignar». Un bloqueo nuevo rechaza solo los pedidos sin confirmar (23/11/2026). [Conflictos](https://help.planningcenter.com/en/142878-scheduling-conflicts-and-blockouts.html)
- **Reprogramar** (30/03/2026): casilla «reset each person's status to their team's default» (normalmente pendiente). Quien rechazó sigue rechazado. No dice si viene marcada. [Reprogramar](https://help.planningcenter.com/en/139460-reschedule-your-plans.html)
- **LIVE** (09/12/2026): muestra «Ahora» y «Sigue», cambia entre duración, hora prevista y proyectada, y tiene tres cuentas regresivas. Si cambia el orden durante el vivo, hay que recargar a mano. [LIVE](https://help.planningcenter.com/en/139479-what-is-services-live-.html)
- **Corrección al plan:** el enlace `auto-schedule-your-team.html` que cita da 404; el vigente es el 142881, ahora leído (no era solo resumen de buscador).

## OnStage

Todo **leído**; ayuda actualizada el 08/12/2026. La primera versión es de 02/2025 y la app cambia casi cada semana: puede quedar vieja pronto.

- **Desde plantilla:** Events → «+» → «Add from Templates» → elegir → ajustar → fecha → revisar personas → guardar. «Solo agregás la fecha». Queda en borrador. [Crear desde plantilla](https://help.getonstage.app/planning-and-schedule/events-create-from-template/)
- **Plantillas:** se crean desde su propia sección (equipo → Event Templates → New); guardan momentos, puestos, personas y recordatorios; no ensayos ni canciones. [Plantillas](https://help.getonstage.app/planning-and-schedule/events-create-template/)
- **Publicar** (3 pasos): antes no se avisa a nadie; al publicar, cada asignado confirma o rechaza. No se puede deshacer. [Publicar](https://help.getonstage.app/planning-and-schedule/events-publish/)
- **Cambiar fecha:** el botón pasa a «Update and Notify Team» y avisa si alguien tiene un bloqueo ese día. La fecha se traba 12 h después de la hora de inicio; para repetir, duplicar. [Editar](https://help.getonstage.app/planning-and-schedule/events-edit-details/)
- **Duplicar:** nombre y fecha; las personas pasan al mismo puesto y se las invita de nuevo al publicar. [Duplicar](https://help.getonstage.app/planning-and-schedule/events-duplicate/)
- **Primer uso:** la tarjeta abre la reunión ya propuesta, sugiere «ponete vos», canciones, publicar e invitar. «Terminar después» guarda el borrador; la tarjeta desaparece al completar las cuatro filas o a las dos semanas. Solo la ve el dueño y «la están probando». [Guía](https://help.getonstage.app/getting-started/start-first-event-guide/)
- **Equipos:** grupos y puestos se crean una vez para todo el equipo. Se invita por enlace, código, correo o usuario. [Grupos](https://help.getonstage.app/team-and-members/events-create-groups/)
- **En vivo:** se inicia desde una canción de la reunión; puede iniciarlo cualquier confirmado; se traspasa el control; si quien dirige se va 15 s, termina. Página comercial sin fecha. [Live Mode](https://getonstage.app/features/live-mode)

## Tecnoiglesia One

Sobre la auditoría del 25/11 (`docs/referencias/tecnoiglesia/`), lo nuevo o distinto:

- **Visto:** «Cómo crear servicios - Tutorial - TI One», canal oficial, **13/02/2026**, 6 min. Muestra la web de escritorio; es anterior a la versión 1.13, puede haber cambiado. [Video](https://www.youtube.com/watch?v=mX_PYp4V6oY)
  - «Crear primer servicio» desde el panel vacío; el asistente tiene 4 pantallas (la auditoría en el celular contó 8 pasos).
  - Los roles se agregan de a uno con su persona; se le pide confirmación al agregarlo y debe tener cuenta.
  - El programa parte de plantillas ya hechas («Culto joven») y suma bloques.
  - Permite duplicar y bajar un PDF eligiendo secciones para mandarlo al equipo.
- **Leído:** la App Store anota en la 1.13 (03/10, año no visible) alta por enlace o QR con rol, reordenar el programa arrastrando y perfil con calendario de disponibilidad. [Ficha](https://apps.apple.com/us/app/tecnoiglesia/id1145127113)
- **Leído:** la web promete disponibilidad y confirmaciones en vivo, sin explicar cómo. No hay ayuda pública (`/ayuda` da 404). [Sitio](https://tecnoiglesia.com/)

## Ideas para Crono Unidos, en orden

El ahorro usa el ejemplo del plan (10 personas, 10 puestos) y es una **estimación**, no una medición. Esfuerzo: S (chico), M (medio), L (grande).

| # | Idea | Etapa | Ahorro estimado | Esfuerzo | Viene de |
|---|---|---|---|---|---|
| 1 | «Copiar la anterior» pide la fecha primero y trae las personas en pendiente; después solo se cambia lo que cambió | 2 | Semanal: de unos 67 a unos 7, más los cambios | M (duplicar ya copia responsables) | OnStage |
| 2 | Al mover la fecha: confirmados vuelven a pendiente, los rechazos se conservan, y el botón dice que avisa («Publicar y avisar al equipo») | 1 | No ahorra toques; corrige el hallazgo 2 | S–M | Planning Center, OnStage |
| 3 | Al elegir persona: lista ordenada (puede primero, luego quién hace más que no sirve) con «ocupado» y «última vez» en la misma fila | 3 | 5 → 2 toques por persona (30 en total); la información ahorra ir a mirar otra pantalla | M | Planning Center, OnStage |
| 4 | Tras la carga automática: «Se cargaron 6 personas» con **Deshacer** | 1 | No suma toques a la carga automática ya planeada; evita revisar puesto por puesto | S–M (el «Deshacer» de PR #405 es solo para canciones) | Planning Center |
| 5 | Tarjeta de primera reunión: próximo domingo y hora ya puestos, cuatro filas con su estado, «terminar después» | 4 | Crear: de 11 a unos 3–5; sin buscar en menús | M | OnStage |
| 6 | La plantilla y la reunión habitual guardan equipos y puestos, y se crean desde «Ajustes de reuniones» | 2 y 4 | Evita marcar equipos cada semana (unos 5) | M | Planning Center, OnStage |
| 7 | Crear varias fechas de una vez, cada una con su plantilla (p. ej. el mes) | 2 | Unos 3 por fecha extra, más de una sola sentada | M–L | Planning Center |

## Lo que contradice o tensiona el plan

1. **La meta de 5 a 10 toques no sale sola con las etapas.** Con plantilla, tras las etapas 1 a 3 quedarían unos 27 (crear 3 + entrar a Personas 1 + asignar 20 + publicar 3) si nadie dijo «puedo» antes. Se llega a la meta copiando personas (idea 1) o si la carga automática cubre casi todo. La etapa 2 dice «Copiar la anterior pide solo la fecha», pero conviene escribir que **también trae a las personas**. Ojo: el 25/11 se descartó «Usar un grupo» porque los grupos varían; copiar la anterior es un atajo optativo, no un grupo fijo, pero la decisión es del propietario.
2. **«A decidir», punto 4 (mover la fecha).** La propuesta «todos vuelven a pendiente» se puede afinar como Planning Center: **quien rechazó o dijo «no puedo» sigue así**. Planning Center lo deja a elección con una casilla; para Crono, sin casilla es más simple y coincide con la regla de duplicar de `AGENTS.md`.
3. **Carga automática frente a «congelado».** `docs/producto/PLAN-PROXIMOS-PASOS-2026-10-26.md` congela la autoprogramación. La etapa 1 solo carga a quien ya dijo «puedo», así que no choca; no conviene estirarla hasta elegir personas solas, como hace Planning Center.
4. **Confirmar sin publicar.** La etapa 1 asigna y confirma al crear, con la reunión todavía en borrador. Planning Center y OnStage no avisan antes de enviar o publicar. Antes de construir, verificar qué ve y qué avisos recibe hoy la persona de un borrador (no verificado acá).
5. **Avisar o impedir.** Las dos apps avisan del conflicto y dejan seguir; la etapa 3 mantiene la protección de cruces y ausencias. No se propone cambiarla, solo saber que es más estricta.
6. **Modo en vivo.** Ninguna etapa lo toca, y no hace falta: lo que Planning Center muestra sale del orden y las duraciones que ya se cargan.

## Sin verificar

- Planning Center: si copiar un plan con «teams» copia **personas** y con qué estado; si la casilla de reinicio viene marcada.
- OnStage: qué pasa con confirmados y rechazados al cambiar la fecha; reuniones recurrentes; carga automática; estados vacíos.
- Tecnoiglesia: pasos de duplicar y de editar plantillas; qué pasa con las confirmaciones al duplicar o cambiar fecha; modo en vivo; si la web y la app siguen como en el video.
- Ninguna fuente da toques medidos. Las fichas de Google Play de OnStage y Tecnoiglesia no cargaron contenido.
