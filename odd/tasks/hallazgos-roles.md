# Hallazgos de la pasada por rol (03/12/2026)

Rama `feat/jerarquia-piloto` · sin migraciones · tandas con commit propio · tests: `npx vitest run`.

## Specs

- **S1** Series en Contenidos: no decir «Sin usar todavía» de una serie con reuniones, ni ofrecer «Eliminar» si la base no puede borrarla.
- **S2** Tipos de reunión y de actividad: no aceptar un nombre repetido (sin distinguir mayúsculas) y decirlo.
- **S3** «Invitar por correo» sin nadie para invitar: no hablar de una lista que no se ve.
- **S4** Disponibilidad: revisar el hueco de 0 px.
- **S5** «Personas del equipo» muestra también a quien no tiene cuenta, marcado «Sin cuenta» y sin acciones.
- **S6** El Responsable de un equipo gestiona sus reuniones habituales desde Equipo › Gestión del equipo, sin abrir Ajustes de reuniones.

## Tasks

- [x] T1 · S1 · inline
- [x] T2 · S2 · inline
- [x] T3 · S3, S4 · inline
- [x] T4 · S5 · inline
- [x] T5 · S6 · inline

## Log

- L1 (03/12/2026): «Ok dale. Resolver todo de a tandas», sobre los 5 hallazgos de `PENDIENTES.md`.
- L2: T1: la base ya impedía borrar (`delete_empty_series` y claves foráneas); el error era de la pantalla. RED 3 de 4, GREEN 26/26.
- L3: T2: control en la acción, sin índice único (los datos reales pueden tener repetidos). RED 4, GREEN 46/46.
- L4: T3: textos con prueba (RED/GREEN) y revisados en la app; hueco medido 0 → 8 px (CSS, sin prueba). Suite 5429 pasan, 13 omitidas; tsc y formato limpios; lint 0 errores. E2E no corridas. S5 queda para el propietario.
- L5 (03/12/2026): sobre mostrar a las personas sin cuenta: «Mostramos». Filas sin acciones; sin la lectura de cuentas no se marca a nadie. RED 3 de 4, GREEN 21/21; visto como Responsable de Música a 360 px. Límite: una persona con cuenta sin aprobar o suspendida fuera del equipo figura como «Sin cuenta».
- L6 (03/12/2026): preguntó «Porque debería quedar cerrado?»; se retiró la recomendación y sobre sumarlo en Equipo respondió «Dale». Probado como Responsable de Música: crear, editar y archivar; Ajustes sigue sin abrirse. Las pruebas de pantalla se corrieron ya implementado (sin RED observado).
- L7: verificación independiente de b66ba15: listo. Corregido: un dato incompleto perdía el equipo (RED/GREEN). Quedan menores: lecturas fallidas sin prueba ni aviso.
