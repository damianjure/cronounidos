# Hallazgos de la pasada por rol (03/12/2026)

Rama `feat/jerarquia-piloto` · sin migraciones · tandas con commit propio · tests: `npx vitest run`.

## Specs

- **S1** Series en Contenidos: no decir «Sin usar todavía» de una serie con reuniones, ni ofrecer «Eliminar» si la base no puede borrarla.
- **S2** Tipos de reunión y de actividad: no aceptar un nombre repetido (sin distinguir mayúsculas) y decirlo.
- **S3** «Invitar por correo» sin nadie para invitar: no hablar de una lista que no se ve.
- **S4** Disponibilidad: revisar el hueco de 0 px.
- **S5** Persona del equipo sin cuenta fuera de «Personas del equipo»: decisión del propietario.

## Tasks

- [x] T1 · S1 · inline
- [x] T2 · S2 · inline
- [x] T3 · S3, S4 · inline

## Log

- L1 (03/12/2026): «Ok dale. Resolver todo de a tandas», sobre los 5 hallazgos de `PENDIENTES.md`.
- L2: T1: la base ya impedía borrar (`delete_empty_series` y claves foráneas); el error era de la pantalla. RED 3 de 4, GREEN 26/26.
- L3: T2: control en la acción, sin índice único (los datos reales pueden tener repetidos). RED 4, GREEN 46/46.
- L4: T3: textos con prueba (RED/GREEN) y revisados en la app; hueco medido 0 → 8 px (CSS, sin prueba). Suite 5429 pasan, 13 omitidas; tsc y formato limpios; lint 0 errores. E2E no corridas. S5 queda para el propietario.
