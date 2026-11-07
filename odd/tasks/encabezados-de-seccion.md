# Encabezados de sección en el cronograma
Objetivo: un tipo de bloque opcional, con nombre propio y sin duración, que agrupa filas como en la opción B del wireframe. Rama `fix/editor-movil-ajustes`. Entrega: `ask-on-risk`. Runner: vitest; E2E local con Supabase.

## Specs
- S1 «a y c» — franja de color por tipo (A) y descansos atenuados (C) en el cronograma. Hecho en 398547f.
- S2 «quiero que se cree la opcion de agregar bloque personalizados que sean como encabezados y se le puedan poner nombres que no agregen tiempor como en la b pero que sea opconal cuando creamos el programa» — nuevo bloque `kind = 'header'`: nombre libre, duración 0, sin responsables, invitados, partes ni subactividades; opcional (botón «Agregar encabezado» junto a «Agregar actividad» y «Tiempo libre»).
- S3 Un encabezado no suma tiempo: los horarios de las filas siguientes no cambian.
- S4 Los encabezados no aparecen en vivo, puntualidad, agenda pública ni «ahora»; sí en el editor, el cronograma interno y la hoja impresa como título de sección; el PDF compartido y la copia sin conexión los omiten.
- S5 Migración aditiva (permite `header` en el check y en la escritura del editor); no se aplica a producción sin autorización del propietario.

## Tasks
- T1 S1 inline — hecho, 398547f
- T2 S2/S5 migración `20261107090000_section_headers.sql` (check, escritura, live, transición, agenda pública, puntualidad) y modelo TS — hecho; probada en transacción local con rollback
- T3 S2 editor: botón «Encabezado» (escritorio y móvil), fila «SECCIÓN», hoja solo con nombre — hecho
- T4 S3/S4 cronograma interno (encabezado + rango + sangría), hoja impresa, descarte en offline/compartir/participantes — hecho
- T5 verificación: unitarios + transacción local; **no corrido** E2E autenticado ni live/público de punta a punta; **no aplicada a producción**

## Log
L1 (2026-11-07, usuario): «a y c y quiero que se cree la opcion de agregar bloque personalizados que sean como encabezados y se le puedan poner nombres que no agregen tiempor como en la b pero que sea opconal cuando creamos el programa»
