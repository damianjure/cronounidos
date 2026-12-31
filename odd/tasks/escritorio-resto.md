# El resto de las pantallas en computadora
Rama `feat/escritorio-resto` (sale de `feat/inicio-recursos-escritorio`, `8a76f18`). Runner: `npx vitest run <archivos>`; cierre `npm run verify` una vez. Entrega: un PR después del de Reuniones, Inicio y Recursos. Fusionar, publicar y migrar la base real: con el OK del propietario.
Bocetos aprobados: `~/.cache/cronounidos/escritorio-31-12/{personas,equipo,mi-servicio,bandeja,reunion,materiales}-{1440,1280}.png`.

## Specs
Para todas (S0):
- Solo desde 1024 px y con `.shell:not([data-preview="mobile"])`. En el celular no cambia nada: ni un texto, ni un píxel, ni un pedido nuevo al servidor (los datos extra se piden desde el navegador con `useDeskRead`, solo si `useWide()`).
- Cada dato lo ve solo quien ya lo ve hoy; ninguna lectura nueva abre acceso y no hay migraciones. Una lectura que falla se dice o se calla, nunca se muestra como cero ni «nadie».
- Lo elegido va en la dirección y volver lo encuentra; una pestaña nueva abre la pantalla propia. Teclado y lector de pantalla: lo elegido con `aria-current`, foco visible.
- Título, pestañas y acciones en la fila de la barra superior (`[data-desk-heading]`); columnas con `.work-desk`, `.work-pane`, `.work-row` (`27-desk-pages.css`). Sin desbordes a 1024, 1280 y 1440, claro y oscuro.
- S1 Personas: equipos con su cantidad a la izquierda, tabla en el centro (Persona, Equipo, Función, «Última vez») y la ficha de la elegida a la derecha: WhatsApp y Correo «solo para quien ya ve el teléfono», funciones, próximas fechas con su estado, «2 veces este mes» y la última vez «solo para quien ya puede ver esas asignaciones», permisos, «Abrir la ficha completa». Sin conteo del año.
- S2 Bandeja: la lista a la izquierda; a la derecha lo elegido con el formulario que ya lo responde. En «no puede»: su motivo y quién puede reemplazarlo, con cuántas veces sirvió este mes y si dijo que puede, y «Elegir» ahí mismo.
- S3 Equipo: selector de reunión y «Recordar a N» arriba; el programa dibujado con la parte del equipo en color; Puestos, Preparación (la tarea muestra solo el día) e Indicaciones a la vez; «Quién puede» en las próximas fechas con «cuántas veces sirvió cada uno este mes, al lado».
- S4 Mi servicio: próximas fechas con hora y función de la persona, la tira del programa, responder ahí mismo y «con quién te toca servir en cada fecha»; las pasadas; y el calendario de disponibilidad al lado.
- S5 Reunión por dentro: volver, título, pestañas y acciones en la barra; el programa dibujado; la lista con Todo / Mi equipo / Lo mío y la actividad elegida al lado. El estado de cada persona «solo a quien ya lo ve»; el tono, igual; «el resto ve nombres y canciones».
- S6 Materiales: reuniones a la izquierda; a la derecha el Setlist y lo de Multimedia de la elegida. Contenidos: la biblioteca con «Dónde se usa», sin equipo, autor ni fecha de subida.
- S7 Mi cuenta, Historial y Administración: solo se limita el ancho.
- S8 Reuniones: en los puestos, el nombre de la persona; en «Qué falta», las tareas vencidas.
- S9 Canciones: «cuándo se usó cada una por última vez» en la lista, solo en computadora.
- S10 Inicio del Responsable: separar «sin nadie» de «sin responder» (también en el celular).
- S11 Migración: «última vez que se usó» y el historial dejan de contar canciones que después se quitaron del Setlist (C88). No borra ni cambia datos.

## Tasks
- [x] T0 base común, `loadServed`, `useDeskRead` — S0 — inline
- [x] T1 Personas — S0, S1 — delegada (unidad paralela)
- [x] T2 Bandeja y Mi servicio — S0, S2, S4 — delegada (comparten `components/respuestas`)
- [x] T3 Equipo — S0, S3 — delegada
- [x] T4 Reunión por dentro — S0, S5 — delegada
- [x] T5 Materiales y Contenidos — S0, S6 — delegada
- [x] T6 migración e historial — S11 — inline
- [x] T7 Reuniones, Canciones, Inicio y anchos — S7–S10 — inline
- [ ] T8 recorrido por rol, celular igual, documentos, verificación única — todas — inline (falta la verificación y el PR)

## Log
- L1 (31/12/2026) «Sí, construilas así»; «Para lo que no exista, o si vos ves, pusiste datos ahí que no existen, o recomendás poner ciertos datos para mejorar la experiencia, decímelos, vemos cómo lo adaptamos, o si los ponemos, para así mejorar la experiencia.»
- L2 (31/12/2026) Lista de datos y agregados propuesta; respondió «parecen bien» y, sobre las tres pantallas hechas y la migración, «Sí, construí todo».
- Riesgo: T6 item 1/3 no (función de lectura, mismo contrato); igual pasa por `rls-reviewer`.
- L3 (31/12/2026) «Le doy los OK ahora para fusionar y aplicar la migración en la base real.» Recorrido por rol y celular igual: hechos; ver STATUS-HISTORIAL.
