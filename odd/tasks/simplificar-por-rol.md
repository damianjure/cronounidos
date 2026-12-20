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
- T4 (S2) etapa B · agentes Sonnet · hecha; falta verla en la app
- T7 (S8) etapa E · agente Sonnet y `rls-reviewer` · hecha; falta verla en la app
- T5 (S5) etapa F · agente Sonnet · hecha; falta verla en la app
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
- L6 20/12/2026, pedido: «termina todo lo del plan /goal despues hace un recorrido y mira como funciona para cada rol y comparalo con la app anterior, manda Personas que prueben los diferentes roles con las reuniones y armar reuniones y hacer pruebas cruzadas de para que vean las canciones, carguen canciones, que el coordinador de programa cargue todo un programa, que le llegue a las personas, eh hacer todo toda la la búsqueda y todo todo el recorrido para todos los roles. Eh hace para una persona que ya que cada rol cumpla una persona que ya tenga experiencia en usos, una persona que no tenga experiencia en usos, una de esas en cada rol. Después recoge todas las opiniones, hace un informe. Después quiero tu propia opinión de lo que hiciste. Y después un juez que A y B y C que miren todo, las opiniones que. Que den su opinión y, también, que hagan un recorrido por la aplicación.»
  - T8 recorrido por rol (seis roles, experta y nueva), copia contra app anterior, con pruebas cruzadas · T9 informe con antes y después · T10 opinión propia · T11 jueces A, B y C, que también recorren la app. Son personas simuladas por agentes: el informe lo dice.
- L7 20/12/2026, pedido: «y te voy a pedir que hagas también con un integrante de multimedia para ver si le llegan las letras y todo y el integrante de música para ver si si puede cargar las canciones y también que vean los programas como si se entienden los programas publicados Eh bueno, eso sí es fácil armar y cuántos toques tiene armar un programa nuevo. […] Fíjate que se intente cubrir todo de una manera que lo harían las personas.»
  - Suma a T8: integrante de Multimedia (letras y diapositivas), integrante de Música (cargar canciones), comprensión del programa publicado por cada rol y toques para armar un programa nuevo, en la copia y en la app anterior.
- L8 20/12/2026, el propietario respondió «Corregí y seguí» después de que el freno de dos fallas parara el trabajo. Causa: `get_message_slides` comparaba el área con `=`; con área nula la condición no cortaba y otro equipo recibía el enlace. Corregido con `is not distinct from`; 25 de 25 en los cuatro archivos de diapositivas.
- L9 20/12/2026, el propietario respondió otra vez «Corregí y seguí» (dos veces) tras el freno. Suite completa: 7.694 bien y 34 mal, por cinco causas, todas corregidas. La importante: la lectura de diapositivas no respetaba la privacidad del ensayo de un equipo; se agregó `20270218121400_message_slides_audience.sql` y su prueba.
- L10 (20/12): Recorrido terminado: 16 personas simuladas (13 prefieren la copia, 3 la anterior) y 3 jueces (los tres eligen la copia: 7, 7 y 7,5 contra 6). Corregido lo confirmado: números iguales en Inicio, Bandeja y barra; aviso abierto = leído; nota propia no cuenta; volver atrás relee la Bandeja (45ff5a8); Inicio de nuevo tan rápido como antes (ae8e251). Lo no corregido quedó en docs/PENDIENTES.md. Las pruebas e2e se editaron leyendo y no se corrieron. Informe para el propietario en docs/propuestas/simplificar-por-rol/INFORME-PRUEBA.html.
- L11 (20/12): Propietario: «Si» (hacer los tres arreglos chicos). Hecho en 6fc165c: Responder con la primera reunión abierta y las demás plegadas (rprog: 3800 → 2027 px de alto), «Ya no puedo» dice qué deja, Inicio sin doble conteo. `npm run verify` pasó en fe6de36 (con el cartel corregido: el detalle iba al costado de la pregunta); huecos de la Bandeja medidos a 360 px en claro y oscuro: 8 entre tarjetas, 16 de cabecera.
