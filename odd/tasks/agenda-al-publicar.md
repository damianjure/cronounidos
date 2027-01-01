# Agenda pública al publicar

Lo que se ve en la agenda pública se elige una sola vez, al publicar, con una plantilla de la iglesia; sale de cada actividad.
Rama `feat/agenda-al-publicar` (sobre `fix/pastilla-responder`), una sola entrega (`single-pr`), pruebas con `vitest`.

## Specs

- **S1.** «Quiero sacarlo desde el lugar donde está hoy»: el editor no pide ni muestra «Visibilidad», «Interna» ni «público/interno».
- **S2.** «Que al publicar, la persona que lo publica pueda elegir» qué se ve; «darle la opción de no publicar en agenda pública o publicar».
- **S3.** «darle que escriba las cosas que quiere publicar»: cómo se lee afuera cada actividad y renglones propios con su hora.
- **S4.** «generar una plantilla de que quiere que publique cada vez»: «Usar esto en las próximas reuniones»; la siguiente ya viene elegida.
- **S5.** «se modifica en algún apartado de configuración»: Administración › Agenda pública.
- **S6.** Una actividad que no está en la plantilla queda oculta hasta elegirla (aprobado con el boceto).
- **S7.** (supuesto) Al volver a publicar se respeta lo ya publicado; solo lo nuevo sigue a la plantilla. Sin plantilla todavía, vale lo que tenía cada actividad.
- **S8.** Sin renglones ni nombres nuevos, el enlace público, «Ahora» y el PDF público dicen lo mismo que antes. Los ensayos y los programas en paralelo nunca salen.

## Tasks

- T1 · Base: columnas, funciones, plantilla y permisos (S2-S4, S8) · en línea
- T2 · Reglas de la elección (S4, S6, S7) · en línea
- T3 · Publicar: caja, hoja y guardado (S2-S4) · en línea
- T4 · Administración y editor sin «Visibilidad» (S1, S5) · en línea
- T5 · PDF público, documentos y recorrido por rol (S8) · en línea

Riesgo: 1 y 2 (formato guardado y lectura anónima): revisa `rls-reviewer` antes del PR.

## Log

- L1 (31/12/2026, propietario): «Quiero sacarlo desde el lugar donde está hoy y ponerlo directamente cuenta al final, cuenta se publica. Que al publicar, la persona que lo publica pueda elegir eh que se que se publica en la agenda pública. y que lo haga desde ahí y darle la opción de no publicar en agenda pública o publicar y darle que escriba las cosas que quiere publicar y también poder generar una plantilla de que quiere que publique cada vez que publicas una reunión así lo ponemos en ese lugar y lo sacamos donde está ahora porque complica la carga […] Mejor al final y después de última se modifica en algún apartado de configuración».
- L2 (31/12/2026, propietario, sobre el boceto): «Construila así. Hago todo el boceto, con plantilla y textos propios, en una entrega aparte».
- L3 (31/12/2026, revisión de permisos): una actividad agregada durante el vivo salía en la agenda sin elegirla. Resuelto en `apply_live_changes`, con prueba en `tests/integration/live-pending-changes.test.ts`. También: con dos actividades del mismo nombre gana la oculta, y sin poder leer la plantilla la primera publicación arranca con todo oculto.
- L4 (31/12/2026): T1 a T5 terminadas y recorridas en la app local: publicar, volver a publicar, apagar, prender, reunión nueva con la plantilla, enlace anónimo, PDF y Administración.
- L5 (01/01/2027, revisión nativa): un renglón con hora anterior al comienzo se publicaba al día siguiente. Ahora vale hasta seis horas antes, con prueba en `tests/public-agenda-choice.test.ts` y `tests/integration/agenda-template.test.ts`.
