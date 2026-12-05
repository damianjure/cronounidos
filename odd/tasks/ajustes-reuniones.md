# Ajustes de reuniones (`/cronograma/catalogos`): flujo y pantalla

Rama `feat/jerarquia-piloto` · sin migraciones ni cambios de permisos en la base · tests: `npx vitest run` · riesgo: ítem 3 (acciones compartidas con el editor y con Contenidos).

## Specs

- **S1** Arriba el chip «‹ Cronograma». Cada elemento es una fila que abre una hoja con sus acciones; las altas son filas. Un solo «Cómo funciona» por pestaña, textos compactados.
- **S2** Series sale de esta pantalla y queda en Recursos › Contenidos, que suma «Archivar/Reactivar» y conserva los avisos de nombre repetido y serie con reuniones privadas.
- **S3** Reuniones habituales: solo las acciones y equipos que la persona puede usar (general: Admin o Responsable de Coordinación; de equipo: Admin o Responsable de ese equipo).
- **S4** «Editar» una reunión habitual (nombre, días, hora; el alcance no cambia).
- **S5** «Guardar como plantilla» deja a la persona en el editor, con aviso.
- **S6** Nueva reunión sin plantillas ya no ofrece «Ver los catálogos».
- **S7** «Tipos de actividad»: sin «0 campos»; «Plantillas de bloque» solo si hay.

## Tasks

- [x] T1 · S1, S3, S4, S7 · pantalla (inline)
- [x] T2 · S2, S5, S6 · Contenidos, editor y alta (inline)
- [x] T3 · medir a 360 px, probar flujos, DESIGN y PENDIENTES

## Log

- L1 (03/12/2026): sobre la propuesta de cinco cambios de flujo más el boceto: «Sí, todo». Antes: «Me gusta cómo lo aplicás, me va. Lo que sí quiero saber […] es revisar el flujo de UX […] Crea la regla y dejala anotada.»
- L2: «Y deja anotado lo que no está verificado.» → `docs/PENDIENTES.md › Sin verificar`.
- L3 (03/12/2026): en la app a 360 px, claro y oscuro, sin desborde ni fallas de contraste; editar reunión habitual, crear/borrar tipo y archivar serie probados (datos restaurados). E2E afectadas 6/6. COMP-6 pasó a probar el menú «⋯» de Cronograma.
- L4 (03/12/2026): verificación independiente: no listo (texto de ayuda falso, avisos de series perdidos); una tanda de correcciones y rechequeo: listo. Suite: 5420 pasan, 13 omitidas; lint 0 errores; formato limpio. Después, ajuste del singular «única reunión». Sin verificar: ver PENDIENTES.
