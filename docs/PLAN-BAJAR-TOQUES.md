# Plan para bajar los toques de las tareas largas

**Estado (24/12/2026): las cinco tandas están aprobadas y construidas, sin publicar.** Los «antes» contados en el código no se comparan bien con los «ahora» medidos: vale la tabla «Medido desde Inicio».

## Resumen

| Orden | Tanda | Toques hoy → después | Frecuencia supuesta | Costo |
| --- | --- | --- | --- | --- |
| 1 | Setlist: agregar canciones sin salir | 40 → 30 | cada semana | medio, sin migración |
| 2 | Persona nueva en una sola hoja | 16 → 7 (21 → 12 con facultad) | cada mes | medio, sin migración |
| 3 | Setlist: equipo del día y voces | 30 → 22 | cada semana | medio, quizá con migración |
| 4 | Reunión en blanco con propuestas | 10 → 4 a 6 | ocasional | bajo, sin migración |
| 5 | Equipo nuevo de corrido | 14 → 8 | rara | medio, sin migración |

**Medido desde Inicio (24/12/2026, celular emulado a 360 px, base local):**

| Tarea | Antes | Ahora |
| --- | --- | --- |
| Setlist completo, eligiendo el equipo del día a mano | 43 | 28 |
| Persona nueva | 16 | 8 |
| Equipo nuevo | 15 | 9 |
| Reunión en blanco | 7 | 7, sin tener que elegir la fecha |

**En la tabla del resumen, todos los «después» son estimados.** Recomiendo empezar por la 1: se usa todas las semanas y las tandas 1 y 3 juntas ahorran unos 18 toques por reunión.

### Cómo se contó

- La base es el recorrido del 23/12/2026 (celular emulado, 360 px): setlist 43, persona 20, equipo 14, reunión 10. Ese registro guardó totales aproximados, no cada toque.
- El camino de abajo está reconstruido leyendo el código. Da 40, 21, 14 y 10. En el setlist quedan 3 toques sin explicar; el antes y el después se comparan con la misma reconstrucción.
- «Campo» es escribir o elegir en un selector y se cuenta aparte.
- La frecuencia es una suposición: la app todavía no tiene uso real.

## Tandas 1 y 3 · Setlist

Caso de referencia: equipo del día de 4 personas, 3 canciones de la biblioteca, 1 nueva con letra, tono y una voz por canción, playlist y compartir.

| Paso de hoy | Toques | Campos | Qué es |
| --- | --- | --- | --- |
| Reuniones → reunión → Setlist | 3 | 0 | Necesario |
| Equipo del día: abrir, 4 personas, guardar | 6 | 0 | **Dato que la app puede tener:** los puestos de Música |
| 3 canciones: abrir el pliegue, «Buscar», «Agregar esta» | 9 | 6 | **Repetido:** el pliegue se cierra y la actividad se elige en cada una |
| Canción nueva: abrir, «Buscar», desplegar, «Cargar y agregar» | 4 | 4 | **Repetido:** buscar y desplegar |
| Su letra: abrir, guardar y volver al setlist | 4 | 1 | **Repetido:** guardar lleva a Recursos |
| Tono de las otras 3 canciones | 0 | 3 | Necesario; ya guarda al elegir |
| Voz de 4 canciones: abrir, «+ voz», «Guardar» | 12 | 4 | «+ voz» sobra para la primera |
| Playlist y «Compartir setlist» | 2 | 1 | Necesario |
| **Total** | **40** | **19** | |

### Tanda 1 · Agregar canciones sin salir (40 → 30, estimado)

- «+ Agregar canción» abre una hoja que **queda abierta**. Se busca al escribir; un toque agrega y la fila pasa a «Agregada».
- Si no está, «Cargar «…» nueva» sigue en la misma hoja, con el título puesto y la letra opcional.
- La actividad se elige una vez, queda a la vista y se recuerda en ese setlist. La primera vez **no se propone ninguna**: hoy se propone la primera, «Previa», y la canción no se ve en Programa (hallazgo H20).
- Guardar una letra desde el setlist vuelve al setlist, a la misma canción.

**Construida el 23/12/2026.** Medido en la app local a 360 px: abrir, agregar 3 canciones, cargar 1 nueva con letra y cerrar son **7 toques; antes, 17** (contados en el código). El resto del recorrido no cambió, así que el total da 30.

```text
┌──────────────────────────────────┐
│ Agregar canciones              ✕ │
│ Se agregan a: Alabanza   Cambiar │
│ ┌──────────────────────────────┐ │
│ │ Buscar: roca                 │ │
│ └──────────────────────────────┘ │
│ Roca eterna                      │
│ Banda Ejemplo          [Agregar] │
│ ──────────────────────────────── │
│ Roca firme                       │
│ Coro Ejemplo          ✓ Agregada │
│ ──────────────────────────────── │
│ + Cargar «roca» nueva            │
│                                  │
│ [         Listo · 2 agregadas  ] │
└──────────────────────────────────┘

┌──────────────────────────────────┐
│ ‹ Canción nueva                ✕ │
│ Título    [ Roca de los siglos ] │
│ Artista   [                    ] │
│ Tono      [ Sol              ▾ ] │
│ Letra (opcional)                 │
│ [                              ] │
│ Etiqueta: Música         Cambiar │
│ Se agrega a: Alabanza    Cambiar │
│ [       Cargar y agregar       ] │
└──────────────────────────────────┘
```

| Función de hoy | Dónde queda |
| --- | --- |
| Buscar en la biblioteca | En la hoja, al escribir |
| Elegir la actividad de cada canción | «Se agregan a · Cambiar»; se puede cambiar entre una y otra |
| Cargar una nueva: título, artista, etiqueta, actividad, tono | Segunda vista de la misma hoja |
| «Reintentar agregar» si quedó a medias | Aviso en la misma hoja |
| Letra faltante en «Revisar y compartir» | Igual; al guardar vuelve al setlist |
| Tono, orden, quitar, nota interna, deshacer, enlaces de las notas, aclaración, playlist, compartir | Sin cambios |

**Riesgos**
- **Pisar una letra:** `add_library_song` devuelve la canción existente si coinciden título y artista, y `save_song_lyrics` reemplaza el texto. La letra del alta se guarda solo si esa canción no tiene una; si tiene, se avisa. Lleva test propio.
- **Agregar la homónima equivocada:** el artista va siempre a la vista y «Agregada» ofrece «Quitar».
- **Dos personas a la vez o dos toques rápidos:** cada agregado usa la versión del setlist. Van de a uno y, si hay conflicto, se actualiza la lista y se avisa.
- **Permisos:** solo quien hoy edita el setlist ve la hoja; con el setlist bloqueado no aparece. Multimedia sigue cargando canciones en Recursos.

### Tanda 3 · Equipo del día y voces (30 → 22, estimado)

**Construida el 24/12/2026.** Medido en la app local a 360 px: el equipo del día se guarda en **3 toques** marcando quién lidera (antes 6, contados en el código) y en **2** sin marcarlo. Sin líder fallaba siempre, también antes de esta tanda: lo arregla la migración `20270218125700`, que va en su propio PR y cada voz, en **2** (antes 3). Con cuatro canciones, el recorrido queda en 22 sumando lo medido y lo que no cambió.

- Equipo del día llega **propuesto** con quienes tienen puesto de Música en la reunión. No se guarda hasta tocar «Guardar equipo del día» (6 → 2).
- En la hoja de la canción, la primera voz ya muestra su selector; «+ voz» queda para la segunda y la tercera (12 → 8).

```text
┌──────────────────────────────────┐
│ Equipo del día           Opcional│
│ Propuesto por los puestos        │
│ (Ana ✕) (Bruno ✕) (Carla ✕)      │
│ + Sumar persona                  │
│ Lidera: Ana              Cambiar │
│ [    Guardar equipo del día    ] │
└──────────────────────────────────┘
```

| Función de hoy | Dónde queda |
| --- | --- |
| Elegir personas y quién lidera | Igual, con la propuesta editable |
| Dejarlo vacío (es opcional) | Igual: sin guardar no cambia nada |
| Hasta 3 voces por canción, y tono | Igual, en la hoja de la canción |

**Riesgos**
- **Tomar la propuesta por guardada:** dice «Propuesto» hasta guardar. Quien respondió «No puede» no se propone.
- **Pisar lo elegido:** si ya hay equipo guardado, no se propone nada.
- **Permisos (comprobado el 24/12/2026 en la base local):** los leen el Responsable de Música, Admin y los integrantes con «Asignar puestos»; un integrante común no, y ve la pantalla sin propuesta. No hizo falta migración.

## Tanda 2 · Persona nueva

Caso: un Responsable suma a alguien a su equipo, con una función e invitación.

**Construida el 23/12/2026.** Medido en la app local a 360 px: **7 toques; antes, 16** (contados en el código). Al juntar con esa misma rama, volver a probar «Agregar una persona por correo sale bien y muestra «Ya está en este equipo»…»: la pantalla que lo mostraba se reemplazó; si no se repite, tacharlo.

| Paso de hoy | Toques | Campos | Qué es |
| --- | --- | --- | --- |
| Equipo → Personas → «Agregar persona» → «Invitar por correo» | 4 | 0 | Elegir el modo se puede evitar |
| Desplegar «¿No está en la lista?» → «Agregar al equipo» | 2 | 3 | Necesario, pero escondido |
| «Invitar a esta persona» → «Invitar» → cerrar | 3 | 0 | **Repetido:** el correo ya se escribió |
| Más → Personas y equipos → persona → equipo → función → guardar → cerrar | 7 | 1 | **Repetido:** se vuelve a buscar a quien se acaba de cargar |
| **Subtotal: persona, función e invitación** | **16** | **4** | |
| Equipo → Personas → persona → facultad → guardar | 5 | 0 | Necesario y separado: exige que ya tenga cuenta |
| **Total** | **21** | **4** | |

Después (estimado): Equipo → Personas → «Agregar persona» → «Cargar nueva» → función → «Invitarla por correo» → botón final. **7 toques y 3 campos.** La facultad sigue aparte, con sus 5 toques: se da a una cuenta, no a una persona invitada.

```text
┌──────────────────────────────────┐
│ Agregar a Música               ✕ │
│ Buscar o escribir el nombre      │
│ [ Lucía Prueba                 ] │
│ Nadie con ese nombre.            │
│ + Cargar a «Lucía Prueba»        │
│ ──────────────────────────────── │
│ Enlace o QR                    › │
└──────────────────────────────────┘

┌──────────────────────────────────┐
│ ‹ Persona nueva en Música      ✕ │
│ Nombre    [ Lucía              ] │
│ Apellido  [ Prueba             ] │
│ Funciones (opcional)             │
│ (Voz ✓) (Guitarra) (Teclado)     │
│ ☑ Invitarla por correo           │
│ Correo    [ lucia@ejemplo.test ] │
│ Va a entrar como Integrante.     │
│ [      Agregar e invitar       ] │
└──────────────────────────────────┘
```

Sin la casilla, el correo no se pide y el botón dice «Agregar al equipo».

| Función de hoy | Dónde queda |
| --- | --- |
| «Ya tiene cuenta» | Resultado de la búsqueda, con «Sumar al equipo» |
| Invitar a alguien del equipo sin cuenta | Su fila «Sin cuenta», con «Invitar» |
| Persona nueva sin invitar | Misma hoja, sin la casilla |
| «Enlace o QR» | Última fila de la primera vista |
| Aviso de persona repetida y «crear igual» | En la misma hoja, antes de guardar |
| Funciones en la ficha | Siguen ahí y también en la fila del equipo |
| Facultades | Igual, en la fila de quien ya tiene cuenta |
| Alta completa y «Cargar varias» de Admin | Sin cambios (el alta de Admin ya son 6 toques) |

**Riesgos**
- **Invitar al correo equivocado:** el correo queda escrito justo arriba del botón y el botón dice «invitar». El aviso final repite la dirección.
- **Que quede a medias:** son tres guardados que ya existen (`create_team_person`, `set_person_team_functions` y la invitación). Si falla el segundo o el tercero, la persona queda cargada, se dice qué faltó y «Reintentar» hace solo eso. Nunca se crea dos veces.
- **Aviso equivocado:** hoy, tras un alta correcta, dice «Ya está en este equipo» (H22). Se corrige acá.
- **Permisos:** solo Responsable y Admin crean personas. Quien solo tiene «Manejar integrantes» no ve «Cargar nueva». En el equipo Coordinación, solo Admin.

## Tanda 4 · Reunión en blanco

**Construida el 24/12/2026.** Medido en la app local a 360 px: **4 toques** aceptando todo, más el título (antes 10, contados en el código). «Quitar» del boceto quedó como «Desmarcar todos».

| Paso de hoy | Toques | Campos | Qué es |
| --- | --- | --- | --- |
| «Crear reunión» → «En blanco» | 2 | 0 | Necesario |
| Fecha: abrir, elegir, aceptar; hora | 3 | 2 | La app ya calcula la próxima fecha libre al copiar |
| «Siguiente» | 1 | 0 | Necesario |
| 3 equipos | 3 | 0 | Suelen repetirse de la reunión anterior |
| Título y «Crear borrador» | 1 | 1 | Necesario |
| **Total** | **10** | **3** | |

Se mantienen las tres preguntas ya decididas. Cambia lo que viene puesto: la próxima fecha libre con el día y la hora de la última reunión, y sus equipos marcados. **Aceptando todo, 4 toques; con uno o dos cambios, 5 o 6 (estimado).** Copiar una reunión (6) queda igual.

```text
┌──────────────────────────────────┐
│ ‹ Atrás             Paso 3 de 3  │
│ ¿Qué equipos participan?         │
│ Marcados los de la última        │
│ reunión.                  Quitar │
│ [✓] Música     [✓] Sonido        │
│ [✓] Multimedia [ ] Stream        │
│ Título    [                    ] │
│ Se va a crear                    │
│ Domingo 3 de enero, 10:00        │
│ 3 equipos                        │
│ [        Crear borrador        ] │
└──────────────────────────────────┘
```

| Función de hoy | Dónde queda |
| --- | --- |
| Elegir fecha, hora, equipos y título | Igual, con propuestas editables |
| Copiar, Reunión habitual, Plantilla | Sin cambios |
| «Se va a crear» y «Ya hay una ese día» | Sin cambios; pasan a ser el control principal |

**Riesgos**
- **Crear en otra fecha sin mirar:** día, fecha y hora se leen en «Se va a crear», pegado al botón. El resultado es un borrador, no se publica ni avisa a nadie.
- **Copiar los equipos de una reunión especial:** se dice de dónde salen y «Quitar» los desmarca.
- **Permisos:** no cambian. Sin reunión anterior visible, todo llega vacío como hoy.

## Tanda 5 · Equipo nuevo

**Construida el 24/12/2026.** Medido en la app local a 360 px: **8 toques** con dos roles y dos personas (antes 14, contados en el código).

| Paso de hoy (Admin) | Toques | Campos | Qué es |
| --- | --- | --- | --- |
| Más → Personas y equipos → Equipos → «Agregar equipo» | 4 | 0 | Necesario |
| «Agregar» → «Ver equipo» | 2 | 1 | **Repetido:** hay que buscar lo recién creado |
| Roles → «Agregar rol» → «Agregar» | 3 | 1 | Se puede pedir junto con el nombre |
| Integrantes → «Agregar integrantes» → 2 personas → «Agregar 2» | 5 | 0 | El botón queda al fondo de la lista |
| **Total** | **14** | **2** | |

Después (estimado): los 4 primeros, «Crear y sumar personas», 2 personas y «Agregar 2». **8 toques y 2 campos**, con mucho menos scroll.

```text
┌──────────────────────────────────┐
│ Equipo nuevo                   ✕ │
│ Nombre    [ Recepción          ] │
│ Roles (opcional)                 │
│ (Puerta ✕) (Sala ✕)  + Otro rol  │
│ [   Crear y sumar personas     ] │
│ Crear sin personas               │
└──────────────────────────────────┘

┌──────────────────────────────────┐
│ Sumar a Recepción              ✕ │
│ Buscar    [                    ] │
│ [✓] Ana Prueba                   │
│ [✓] Bruno Prueba                 │
│ [ ] Carla Prueba                 │
│ ── fijo abajo ────────────────── │
│ [      Agregar 2 personas      ] │
└──────────────────────────────────┘
```

| Función de hoy | Dónde queda |
| --- | --- |
| Crear solo el equipo | «Crear sin personas»; abre el equipo |
| Casilla «Activo» al crear | Se va del alta; sigue al editar |
| Agregar roles e integrantes después | Igual, en sus pestañas |
| «Crear un equipo» en Equipo › Gestión | Sigue, con la misma hoja; Coordinación solo ve lo que hoy puede |

**Riesgos**
- **Equipo repetido:** hoy se puede crear «música» habiendo «Música» (H08). Se avisa sin distinguir mayúsculas ni tildes. Impedirlo también en la base sería una migración aparte.
- **Que quede a medias:** el equipo se crea primero. Si fallan los roles, se abre igual, se dice qué faltó y no se crea otro.
- **Permisos:** Coordinación puede crear equipos, pero no siempre roles o integrantes. Cada parte se muestra solo con su permiso actual.

## Decisiones del propietario

Se responden al llegar a cada tanda; ninguna frena la elección de la primera.

| # | Tanda | Decisión | Recomendación |
| --- | --- | --- | --- |
| 1 | 1 | ¿Qué actividad se propone al agregar canciones? | Ninguna la primera vez; después, la última usada en ese setlist. No adivinar por el nombre. |
| 2 | 1 | ¿Se puede cargar la letra al crear la canción desde el setlist? | Sí, opcional. |
| 3 | 1 | ¿Y los enlaces de YouTube y Spotify? | No por ahora: el 04/12/2026 se decidió que van en la ficha. |
| 4 | 2 | ¿La casilla «Invitarla por correo» llega marcada? | No: mandar un correo se elige. Cuesta un toque, ya contado. |
| 5 | 2 | ¿El correo se guarda como contacto de la persona? | No: hoy el alta del Responsable no lo guarda. Cambiarlo toca datos privados. |
| 6 | 3 | ¿Proponer el equipo del día desde los puestos? | Sí, siempre como propuesta sin guardar. |
| 7 | 4 | ¿Marcar los equipos de la última reunión? | Sí, diciendo de dónde salen. |
| 8 | 5 | ¿Nombrar al Responsable al crear el equipo? | No: requiere cuenta y su aceptación. Queda como hoy. |

## Cómo se construye cada tanda

1. Boceto y textos aprobados. Los de acá son un punto de partida.
2. Rama desde `main` con los seis arreglos del recorrido (H01, H09, H10, H14, H18 y H33) ya incluidos: tocan Bandeja, Personas de la reunión y agenda.
3. Un test por riesgo y por permiso que se nombra arriba.
4. Recorrido por rol a 360 px, claro y oscuro, contando toques, campos y scroll con el mismo caso de referencia, antes y después.
5. La pantalla queda en `DESIGN-PANTALLAS.md`; lo pendiente, en `PENDIENTES.md`.

Las tandas 1 y 3 tocan el setlist: van una después de la otra. Las demás son independientes.

## Qué no se comprobó

- No se corrió la app ni se volvió a contar: se leyó el código y se miraron las capturas del recorrido.
- No se probó en un celular real, donde el teclado y el selector de fecha pueden sumar toques.

## Dónde está en el código

- Setlist: [pantalla](<../src/app/(interno)/repertorio/[id]/page.tsx>), [acciones](<../src/app/(interno)/repertorio/[id]/actions.ts>), [letra](<../src/app/(interno)/canciones/actions.ts>), [próxima reunión](../src/lib/music/next-meeting.ts).
- Personas: [Equipo](<../src/app/(interno)/mi-area/equipo/page.tsx>), [invitaciones](../src/components/team-invitations.tsx), [acciones](<../src/app/(interno)/mi-area/invitaciones-actions.ts>), [funciones](../src/components/directory/team-functions-form.tsx).
- Reunión: [formulario](../src/components/editor/new-meeting-form.tsx).
- Equipos: [Personas y equipos](<../src/app/(interno)/personas/page.tsx>), [sumar integrantes](https://github.com/damianjure/cronounidos/blob/bc6949c3171c4be19a8fc91f9bcb68d5158fa75e/src/components/directory/add-members.tsx), [crear equipo desde Equipo](<../src/app/(interno)/mi-area/actions.ts>).
