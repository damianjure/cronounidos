# Simplificar Crono Us por rol (copia de prueba)
Rama `feat/simplificar-por-rol`, desde `origin/main` `2f9b3ac`. Entrega: una sola rama, sin fusionar. Tests: vitest; cierre con `npm run verify`.
Especificación completa: `docs/propuestas/simplificar-por-rol/PLAN-DE-CONSTRUCCION.md` y dibujos en `generar.mjs`.

## Specs
- S1 Etapa A del plan. S2 Etapa B. S3 Etapa C. S4 Etapa D. S5 Etapa F.
- S6 «si queda la que estamos haciendo hasta ahora igual»: `main`, la app publicada y la base real no se tocan.
- S7 «que con Opus vos orquestes y que el trabajo de código lo haga Sonet».
- S8 Etapa E del plan, aprobada el 20/12/2026: «Las diapositivas sí pueden ir a multimedia». Supuesto propuesto y no objetado: se pasan al publicar y se actualizan al volver a publicar; Multimedia nunca ve el mensaje ni quién predica. La migración se aplica solo a la base local.
- S9 «Al final mostrame el antes y el después.»
- Fuera: subir a internet (20/12/2026: «No, solo en la Mac»).

## Tasks
- T1 (S1) etapa A · agente Sonnet · hecha; rojo 9 de 9, verde 61 de 61
- T2 (S3) etapa C · agente Sonnet · hecha; verde 61 de 61; falta verla en la app
- T3 (S4) etapa D · agente Sonnet · hecha; verde 104 de 104; falta verla en la app
- T4 (S2) etapa B · agentes Sonnet · pendiente
- T7 (S8) etapa E · agente Sonnet y `rls-reviewer` · en curso
- T5 (S5) etapa F · agente Sonnet · pendiente
- T6 recorrido por rol, medición, verify y documentos · pendiente

## Log
- L1 20/12/2026, pedido: «Te voy a pedir que arranques además vas a si queda la que estamos haciendo hasta ahora igual y si puedes hacer la copia hace todo eh el 1 el 2 y el 3 que quede completo el plan que te mandé yo ahora […] Yo vuelvo en cuatro horas.»
- L2 20/12/2026: «quiero que con Opus vos orquestes y que el trabajo de código lo haga Sonet.» Las cuatro preguntas previas quedaron sin contestar.
- L3 20/12/2026, reparto de la etapa B (decisión de quien dirige):
  - T4a «Responder» y número: `src/lib/bandeja.ts` (lista pura), `src/lib/bandeja-load.ts` (lecturas), `src/app/(interno)/bandeja/`, `src/app/api/bandeja/route.ts`, `src/components/bandeja/responder*`, `count-badge*`.
  - T4b «Leer», «Enviado» y «+ Nuevo»: `src/lib/bandeja-lectura.ts`, `src/components/bandeja/leer*`, `enviado*`, `nuevo*`.
  - Contrato de T4b para T4a: componentes de servidor `BandejaLeer`, `BandejaEnviado` (`{ access, query }`) y `BandejaNuevo` (`{ access }`), y `loadUnreadCount(client, orgId, userId): Promise<number | null>` (avisos y notas sin leer de Leer; `null` si falló una lectura).
  - T4c después: menú, barra, redirecciones, enlaces viejos y destinos de las acciones. Mientras tanto las acciones siguen volviendo a las pantallas viejas.
  - «Alguien no puede y sigue sin reemplazo»: `coverage_matrix` para encontrar puestos sin cubrir de las próximas reuniones y `team_stepped_down` para esos equipos; ambas ya limitan el acceso.
- L4 20/12/2026: «Las diapositivas sí pueden ir a multimedia. La app actual no la toques. La pantalla es avanzada sin esperarme. Al final mostrame el antes y el después. Internet ya te respondí.» Reabre la etapa E; las pantallas avanzan sin revisión previa.
- L5 20/12/2026, diseño de la etapa E (decisión de quien dirige): no se copia el enlace ni se toca `get_material`. Una tabla nueva guarda la marca por reunión y actividad; una lectura nueva devuelve, solo a quien hoy recibe enlaces (`private.block_link_area`), el enlace de diapositivas del mensaje de la revisión **publicada**. Así desmarcar lo retira al instante, no hay copias viejas y `contentVersion` no cambia. Diferencia con lo propuesto: si se corrige el enlace en la biblioteca, llega sin volver a publicar.
