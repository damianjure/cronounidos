# Plan UI/UX por pantalla, medido (17/12/2026)

**Estado al 21/12/2026:** cerrado en lo planeado: tandas 0 a 7 publicadas (#519, #524, #527, #529, #532, #539, #541; #542 de seguimiento). Abierto solo lo de «Pendientes que quedan fuera de las tandas»: arrastrar en el Setlist y probar Setlist y Nueva reunión en un celular real con lector de pantalla.

Mejorar la UI y la UX de las pantallas de más uso con cambios reales, no solo dibujos: cada pantalla se diseña con las skills de diseño, se construye y se mide antes y después. Nació de la revisión crítica del informe de wireframes de Codex del 16–17/12/2026. Las decisiones están en `docs/DECISIONS.md` y los ítems sueltos en `docs/PENDIENTES.md › Diseño, textos y pantallas` (los que empiezan con «Plan UI/UX 17/12»).

## Dónde quedamos (leer esto primero al retomar)

| Tanda | Estado | Cómo quedó |
|---|---|---|
| 0. Línea de base de toques | ✔ Hecha | Método y números en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`. Se repite después de cada tanda. |
| 1. Setlist (`/repertorio/[id]`) | ✔ **Publicada** (PR #519, 17/12/2026) | Equipo del día plegado en una fila, una fila por canción con hoja de edición, «+ Agregar canción» de contorno, «Compartir» fijo abajo. Pantalla de 5 716 a 2 155 px; scroll de la tarea de 5 523 a 4 px, pero **los toques subieron de 4 a 7** (hay que abrir cada fila para cambiar el tono). Lo corrige la tanda 3 B. |
| 2. Nueva reunión | ✔ **Publicada** (PR #519, 17/12/2026) | «Copiar una reunión» en hoja con «Pasadas» y «Próximas», choque de fecha dicho una sola vez debajo de la fecha con «Abrir esa» y «Pasar al {próxima libre}» (`nextFreeDate`), «Qué se copia» en una línea, un solo botón principal, textos y contador de pasos corregidos. Scroll de 577 a 4 px; toques iguales. |
| 3 A. La reunión › Te toca y Personas | ✔ **Publicada** (PR #524, 17/12/2026) | Las tres respuestas de «Te toca» en una fila («Aún no sé» solo dentro de la reunión, porque a 360 px se cortaba); los filtros cuentan los mismos puestos que el titular; «Responsables» y «Solapamientos» como filas. Te toca de 217 a 104 px en Personas; scroll hasta el primer equipo de 190–247 a 104–134 px. |
| 3 B. Setlist › tono desde la fila | ✔ **Publicada** (PR #527, 17/12/2026) | Selector de tono en la fila (96 × 44 px) que guarda solo. «3 tonos y compartir»: de 7 toques a 1 (más las 3 elecciones), scroll 9 px. Costo: la fila pasa de 56 a 76 px. |
| 4. En vivo | ✔ **Publicada** (PR #529, rama `claude/ui-ux-en-vivo-57af59`, fusionado) | «Después» plegado (399 → 44 px; pantalla de Coordinación 1 428 → 1 021 px); «Vista escenario» en «Más acciones» para quien opera (quien solo mira conserva el botón arriba, porque no tiene «Más»). «Siguiente» ya estaba abajo, sin scroll: no se movió y lo cuida un test. **Falta:** que termine `verify:push`, push, PR, correr el E2E `live-stage.spec.ts`, celular real. Se quedan la barra de progreso, el punto verde y el reloj. |
| 5. Editor de actividad | ✔ **Publicada** (PR #532, rama `claude/ui-ux-editor-actividad-204264`, fusionado) | Subir/Bajar al menú «···»; Nombre y Minutos en una fila con «−»/«+» de a 5; «Nombre», «Minutos», «Agenda pública»; «+ Nota privada» a pedido; Datos **no** se pliega. Canciones: fila con selector de tono compartido con el Setlist (`SongKeySelect`), asa y «Quitar»; catálogo detrás de «+ Agregar canciones» (abierto solo con la lista vacía). Medido a 360 px con 5 canciones: Datos 914 → 751 px, Canciones 1 416 → 424 px; **empeora:** +1 toque para abrir el catálogo y para escribir la primera nota; la fila de canción es de 52 px con el título en dos líneas; un nombre largo se corta en su campo. Sin voces en la fila (no están en el editor). Detalle y números en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`. |
| 6. Material de Multimedia y Biblioteca | ✔ **Publicada** (PR #539, rama `claude/ui-ux-material-biblioteca-8acec6`, fusionado; #542 sumó nombre, fecha y enlace del material) | Material: «‹ Materiales» arriba a la izquierda, estado a la derecha del nombre, letra en tipo normal, «Marcar como preparado» de contorno, ayuda en «Cómo funciona»; los dos plegados ya no son tarjetas dentro de la tarjeta. Biblioteca: chips «Sin letra N» y «Sin enlaces N» (atajos a `letra=sin` y `enlaces=sin`), filas de 64 px con «· sin letra» en gris, «usada el…» en la ficha. **«Sin enlaces» no existía como filtro:** hay una migración aditiva (`20270218120600`, `p_links` y `library_song_gaps`) que hay que aplicar al Supabase real antes de publicar (sin ella la pantalla anda, sin chips). Medido a 360 px: Material 2 456 → 2 281 px; Biblioteca fila 90–139 → 64 px, 3 → 5 canciones sin desplazar, 2 → 1 toque para ver las sin letra. **Empeora:** una fila nueva de chips; «usada el…» pide abrir la ficha. Falta: celular real, lector de pantalla, Canva real. Detalle en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`. |
| 7. Reuniones, Inicio y Cierre | ✔ **Publicada** (PR #541, rama `claude/ui-ux-reuniones-inicio-cierre-b3defc`, fusionado) | Reuniones: un solo selector «Próximas · Mías · Historial»; «Cobertura del mes» sale de la Lista y queda solo en Calendario; «Publicada» sin pastilla; «Con cambios sin publicar» solo para quien edita; fecha y «N de M confirmaron» en un renglón. Inicio: una reunión, un lugar (Para hacer sin las asignaciones ya listadas, Próximas solo donde no hay puesto, sin «Publicado», fechas cortas); «Probar con una reunión de ejemplo» solo sin reuniones. Cierre: la pestaña aparece cuando la reunión empezó en vivo o terminó. Medido a 360 px (claro y oscuro, 5 roles): Lista 2 581 → 2 173 px y primera reunión de y=481 a y=337; Inicio Coordinación 1 930 → 1 412, Responsable de Música 1 681 → 1 285, Integrante 1 704 → 1 348; **empeora:** el Cierre de hoy antes de empezar ya no tiene la pestaña (un toque más lejos, por Personas) y «Mías» se perdió del historial (siempre fue así). Sin migraciones. Detalle en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`. |

~~**Lo siguiente (al retomar con «comenzar»):** 1) Pedir el OK del propietario para fusionar el PR de la tanda 5 (editor de actividad) y, si sigue abierto, el #529 de En vivo. 2) Abrir la tanda 6 (Material y Biblioteca) en una sesión nueva de Sonnet medio desde `main`, con el brief de «Cómo se trabaja cada tanda». 3) Después, la tanda 7. Cada sesión abre su PR y para; fusiona la sesión principal con el OK del propietario. **Ojo:** la sesión de En vivo corrió un `pkill -f next-server` sin filtrar; si otra sesión perdió su servidor local, es por eso.~~ **Estado al 21/12/2026:** las siete tandas están publicadas y no queda ninguna tanda por abrir. Lo siguiente, si se retoma el plan: los «Pendientes que quedan fuera de las tandas» (abajo) y repetir la línea de base de toques (tanda 0) sobre las pantallas ya publicadas.

## Qué no se toma del informe de Codex

- **Reuniones:** el boceto pone cuatro filas de controles antes de la primera reunión, y su «antes» era una captura vieja.
- **Cierre:** solo cambiaba de orden dos tarjetas.
- **Editor › Personas:** cinco radios abiertos para filtrar por equipo; el filtro va en chips, como en el resto de la app.
- **Anuncios:** dos «guardar» («Agregar enlace» y «Guardar actividad»); «Compartir con Multimedia» queda sin decidir.
- **Personas:** la tarjeta de tres sistemas de conteo; se conserva la de hoy con los números corregidos.

## Cómo se trabaja cada tanda

1. **Flujo y diseño, en este orden, con la salida escrita en el PR:** `tres-reglas` (flujo, textos y prueba con todos los roles), `diagnostico-ui-generica` (índice G01–G12 y orden de arreglo), `copy-de-interfaz` (tabla de textos antes/después, C1–C7), `sistema-visual-con-intencion` y `navegacion-y-datos-en-movil`. Leer el `references/criterios.md` de cada skill. Si una skill choca con `DESIGN.md` (por ejemplo, su escala de 13 px contra el mínimo de 14), gana `DESIGN.md` y se dice.
2. **Boceto** con los tokens reales (`src/app/tokens.css`), Nunito Sans y las medidas del Estándar de pantalla, al lado de la captura de hoy con los mismos datos. Sin boceto gris: un boceto prolijo contra una captura real no compara nada.
3. **Construcción** con prueba primero para la lógica (por ejemplo `nextFreeDate`, la suma de Personas).
4. **Medición:** los toques con el método del documento 19, más `node scripts/medir-aire.mjs` y `node scripts/auditar-diseno.mjs` a 360 px, en claro y oscuro. Se informa también lo que empeora (como los toques del Setlist).
5. **`DESIGN.md`** registra el cambio aprobado en el mismo PR; `docs/PENDIENTES.md` tacha lo hecho.

Las tandas las construye una sesión aparte en Sonnet medio, en su propia rama desde `main`: prueba su cambio una vez (`npm run verify:push`), sube, abre el PR y para. **No fusiona**: fusionar y publicar piden el OK del propietario. Los pasos pesados van de a uno por `vigia-run.py`. Solo datos ficticios en la base local; si un script cambia datos, se dice cuáles.

## Decisiones del propietario

- **17/12/2026:** al copiar una reunión, si la fecha propuesta ya tiene una reunión, se ofrece la próxima fecha libre del mismo día de la semana (ver `docs/DECISIONS.md`).
- **17/12/2026:** el orden de las tandas es el de la tabla de arriba.
- **17/12/2026:** aprobados los bocetos de las tandas 5 y 6; en Datos, minutos con «−» y «+» de a 5; en la Biblioteca, «usada el…» sale de la lista y queda en la ficha.

## Pendientes que quedan fuera de las tandas

- Setlist: arrastrar para reordenar con el asa (pide dnd-kit y una acción que guarde el orden completo).
- Probar Setlist y Nueva reunión en un celular real, con lector de pantalla y con los roles que faltan (solo se probó con Responsable de Música y admin).
- La base local de auditoría quedó con dos borradores cancelados y un Setlist en «Compartido · versión 1» por la medición del 17/12 (datos ficticios).

## Referencias

- Bocetos y capturas de la revisión (fuera del repo, en la máquina del propietario): `~/.codex/visualizations/2026/12/16/01a27d1e-717b-7e61-8715-022351683b2b/Plan-UI-UX-antes-despues.html` (tandas 1–4) y `Bocetos-tandas-5-6.html` (editor, Material y Biblioteca) y el informe de Codex `Crono-Us-cambios-recorridos-wireframes.html` en la misma carpeta.
- Hallazgos de código que motivaron cambios: `src/components/meeting/personas-summary.tsx` (titular por requeridos, filtros por todos); `src/lib/worship/day.ts` (la pista nombraba «Crear borrador» en un paso con «Siguiente», corregido en #519); `src/lib/new-meeting.ts` (`latestPerMeeting` ya ordenaba pasadas y próximas; faltaba mostrarlo).
