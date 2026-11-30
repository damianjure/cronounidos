# Pendientes 8, 14 y 33 (Crono Unidos, 29/11/2026)
Tres ítems de docs/PENDIENTES.md decididos por el propietario. Rama feat/pendientes-8-14-33 desde main.

## Specs
- S1 (ítem 14): Recap de equipo del Coordinador: cuando falla la lectura se muestra exactamente «No se pudo cargar el resumen del equipo». Hoy: supabase/migrations/20261216090000_meeting_summary_team_scope.sql:142-145 (no se edita la migración; se cambia el código que lo muestra) y src/app/(interno)/inicio/page.tsx (summaryFailed, ~línea 404-427).
- S2 (ítem 33): «Agendar» y «Cómo llegar» en la agenda pública (src/app/page.tsx). La dirección sale de «Un campo de dirección en la iglesia (ajustes)»: se carga una vez y vale para todas las reuniones. Migración aditiva nueva, pasa por rls-reviewer; sin dirección cargada no se muestra «Cómo llegar». Solo la agenda pública publicada; sin borradores ni nombres de personas.
- S3 (ítem 8): Ficha de la canción, tramo 1 completo de docs/DECISIONS.md «Canciones: ficha por canción en 3 tramos — 25/11/2026»: arriba título y artista; chips de tono, BPM y etiqueta; «Agregar a una reunión»; pestañas Letra · Acordes · Video · Historial (Acordes queda vacío/«Próximamente» hasta el tramo 2). Tramo 1: letra (con su revisión), YouTube y Spotify, BPM e historial de reuniones donde se usó. Luego «Agregar a una reunión» en la ficha.
- S4: Textos de interfaz en español rioplatense como el resto de la app; ayuda y docs actualizadas; tests por la interfaz pública.

## Tasks
- [x] T1 S1 inline (parent)
- [ ] T2 S2 worker A. Superficies: supabase/migrations/ (archivo nuevo), src/app/page.tsx, ajustes de la iglesia, tests
- [ ] T3 S3 worker B. Superficies: src/app/(interno)/canciones/**, src/lib/music/**, tests de canciones

## Log
L1 (usuario): «Dale, actualizábalo ahora y sigamos con los ítem ocho catorce y treinta y tres.»
L2 (usuario): ítem 14 → «No se pudo cargar el resumen del equipo»; ítem 33 → «Un campo de dirección en la iglesia (ajustes)»; ítem 8 → «Tramo 1 completo, luego «Agregar a una reunión»».
