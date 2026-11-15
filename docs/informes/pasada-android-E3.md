# Pasada en Android · E3 — Biblioteca y contenidos (14/11/2026)

Hecha como Admin en el teléfono (Chrome, 411 px). Capturas `E3-*.png` en `docs/informes/pasada-android/`.

## Qué se hizo
Canciones (búsqueda, etiquetas, paginación 50/pág., vacío, alta, duplicado, campo vacío), repertorio de «Domingo completo» (agregar canción nueva), material de Multimedia, contenidos reutilizables, catálogos (tipo de actividad), roles generales, alta y baja de persona.

## Resultados
| Prueba | Estado |
| --- | --- |
| Lista de canciones, búsqueda, etiquetas, paginación (`page=2` → 10 canciones) | Funciona |
| Búsqueda sin resultados («No encontramos “zzzz”. ¿La agre…») | Funciona |
| Alta de canción; título vacío («Completa este campo»); duplicado («Ya existe: «Camino abierto»») | Funciona |
| Repertorio: cargar canción nueva (avisa «no tiene letra… se agregó igual») | Funciona |
| **Repertorio: buscar una canción de la biblioteca** | **Falla (Alta)** |
| Material de Multimedia por bloque | Funciona |
| Tipo de actividad: crear y agregar campos | Funciona |
| Rol general: crear («Directorio actualizado.») | Funciona |
| Eliminar persona: confirmación, y error si está en uso | Funciona, mensaje pobre |
| Sin desbordes horizontales; consola sin errores salvo el 404 del buscador | Funciona |

## Falla encontrada
**Buscar en el repertorio da 404.** El formulario «Buscar» de `src/app/(interno)/repertorio/[id]/page.tsx:433` usa `action={`/repertorio/${id}`}` sin el prefijo `/crono`; el navegador va a `/repertorio/<id>?q=…` y muestra «No encontramos esta página». Mismo tipo de error que el ítem 49 del 12/11. Efecto: no se puede agregar al repertorio una canción ya existente de la biblioteca; solo cargar una nueva (duplicando). Severidad Alta (flujo central de Música).

## Fricciones de UI/UX
1. Tras «Agregar» una canción no hay aviso visible (la URL lleva `?ok=agregada`, pero no se ve texto); la lista no muestra dónde quedó la nueva.
2. El alta de canción solo pide título, artista y etiqueta; enlaces, BPM y letra se cargan en otra pantalla (Contenidos); no se dice.
3. «Gestionar canciones» y «+ Agregar» siguen como acciones separadas con diferencia poco clara (ítem 32).
4. Equipos: «1 integrantes visibles» (concordancia) y «visibles» sin explicar (ítem 37).
5. «Repertorio» de «Domingo completo» figura «Sin canciones» aunque el programa tiene bloque de alabanza con tres entradas: el repertorio no se alimenta de las notas del bloque; conviene explicarlo.
6. Eliminar persona en uso: «El registro está en uso o no se puede eliminar.» no dice dónde (ítem 56).
7. Las listas, el playlist y la carga nueva viven dentro de desplegables cerrados («¿No está? Cargarla nueva»): hay que saber que existen.
8. Rol especial «Consulta» vs «Pastor» sigue distinto (ya anotado en E2).

## Arreglos sugeridos (sin aplicar)
1. Usar la ruta con prefijo (Link/`router`, o `action` como Server Action) en el buscador del repertorio; revisar todos los `<form action="/…">` (solo este apareció en el código).
2. Toast o franja visible tras agregar canción.
3. Texto de ayuda en el alta: «Enlaces y letra se agregan en Contenidos».
4. Pluralizar «integrante(s)»; explicar «visibles».
5. Error de eliminación: listar dónde se usa.

## No se probó
Editar y borrar canciones desde Contenidos, series, mensajes, anuncios y recursos (`/recursos/[id]`); playlist y compartir repertorio; tema oscuro de la casilla del alta (ítem 1); «Podés agregarlo como integrante» (ítem 2); botón «Activo» en la ficha (ítem 56); ficha de equipo (ítem 57). Se retoman en E5 (Música/Multimedia).

## Datos a limpiar
Canción «Ñandú en el río (prueba)» y «Canción de repertorio (prueba)», tipo de actividad «Testimonio act (prueba)», rol «Rol de prueba E3»: los borra `--limpiar`.
