# Auditoría de pantallas · 20 · Cargar un programa: opinión de tres personas (18/12/2026)

Fecha: 18/12/2026. Código: `main` en `3b51062` (con las tandas 1 a 7 del plan UI/UX y el #542 ya fusionados; ningún PR abierto). Build de producción local contra Supabase **local** rearmado de cero (todas las migraciones y la semilla `scripts/fixtures/pasada-android.mjs`, datos ficticios `@pasada.invalid`). Nunca el Supabase real.

## Cómo se hizo

- Recorrido real en la app, a 360 × 780 px, táctil, claro, como Coordinación (`rprog`), con Playwright: Inicio → Nueva reunión → En blanco → fecha → equipos y título → Crear borrador → tres actividades con las pastillas → Guardar ahora → ficha de «Alabanza» (minutos, equipo, tres canciones) → Guardar actividad → «Para completar» → Personas → agregar un puesto de Guitarra → Publicar. Además, los caminos «Copiar una reunión» y «Ejemplo «Culto dominical»». 22 capturas con una línea neutra que dice qué se tocó.
- Tres personas simuladas, cada una en un agente aparte, **ciegas**: no vieron las mediciones anteriores, ni el código, ni la opinión de las otras; solo las capturas y la lista de toques.
- Además, la opinión del tester (yo), con lo que pasó de verdad al usar la app.

## Las tres personas

| Persona | Quién es | Nota | En una frase |
|---|---|---|---|
| Marta | 58 años, voluntaria, nunca cargó nada, usa WhatsApp | **5/10** | «Armar la lista de actividades es un 8; todo lo que viene después, publicar y asignar personas, es un 3». No terminaría sola. |
| Lucas | 34 años, coordina hace 6 años, usó Planning Center y planillas | **6/10** | Copiar y ajustar le sirve; de cero, 5. Le preocupa publicar con huecos sin aviso y los tres niveles de guardado. |
| Sofía | 27 años, pastora de jóvenes, cubre a la coordinadora, sábado 23 h en el colectivo | **5/10** | Llega a publicar, pero no tranquila: no sabe si la música quedó asignada y el cartel de publicar no le avisa lo que falta. Con eso arreglado, «subiría a 8». |

### En qué coinciden las tres (lo más firme)

1. **Publicar no avisa lo que falta** (captura 18). La reunión se publicó con 3 actividades «Sin responsable», un puesto de Guitarra vacante y ningún equipo con puestos, y el cartel solo dice «No se avisará a nadie. Va a aparecer en la agenda pública.». Las tres lo marcan como lo más peligroso; dos piden «Faltan…, ¿publicar igual?». Además «No se avisará a nadie» las deja pensando cómo se entera la gente, y dice «cambios» la primera vez que se publica.
2. **Asignar a la música es largo y confuso.** «Equipo principal: Música» en la ficha no asigna a nadie; «Sin responsable», «3 sin voz principal», «Responsable de participación», «Agregar puestos» con Rol, Prioridad y el párrafo «Crítico: cuenta para la cobertura…» son cuatro conceptos para «que toque Juan la guitarra». Las tres querrían una sola acción «Asignar a alguien» desde la fila del programa.
3. **El guardado se siente doble.** «Guardado ✓» → «Cambios sin guardar» + «Guardar ahora» → «Guardar actividad» en la ficha → «Borrador guardado. La agenda publicada no cambió.». Ninguna sabe si se guarda solo.
4. **El comienzo tiene cuatro caminos sin recomendación** (captura 02), con «Reunión habitual» vacía que manda a Ajustes.
5. **«Ejemplo «Culto dominical»» abre «Nueva plantilla»** (captura 22), un formulario de texto con minutos y una lista larga de puestos con «−»/«+», en vez de una reunión. Sofía «ahí abandona»; Marta «se perdería».
6. **Lo que sí funciona, para las tres:** los pasos 2 y 3, las pastillas de actividades y equipos, los horarios que se calculan solos, «Borrador · sin publicar», «Para completar: N sin responsables» como lista de lo que falta, «Seguir editando» y «Ver publicado / Compartir».

### Solo Marta (alguien nuevo)

Las palabras: «borrador» (cree que es una prueba que no vale), «publicar», «puesto», «responsable», «cobertura», «voz principal», «sin tono», «En orden · 0». Los avisos amarillos y rojos («Cobertura baja», «Vacante») los lee como errores suyos y no dicen qué hacer. En Inicio, «Tarea vencida» la asusta.

### Solo Lucas (alguien que ya sabe)

Poner el título a mano en el paso 3 (podría proponerse), y que al copiar no se vea cuál fue la última reunión de ese tipo.

## Lo que verifiqué de lo que dijeron

- **Equivocado (Lucas):** «los minutos van de a 1, hay que tocar + quince veces». No: van de a 5 (se tocó 3 veces para pasar de 5 a 20). Descartado.
- **A medias (las tres), el guardado:** la app guarda sola el borrador a los 4 s de un cambio (`AUTOSAVE_DELAY_MS`, `src/lib/editor/autosave.ts`), avisa antes de salir con cambios (`use-unsaved-changes.ts`) y guarda una copia local. No se pierde nada; el problema es que **no se nota**: el botón «Guardar ahora» y el cambio de «Guardado ✓» a «Cambios sin guardar» hacen creer que hay que guardar a mano. (En la prueba automática, al cerrar el navegador antes de 4 s se perdieron las actividades; una persona no cierra tan rápido.)
- **Confirmado:** publicar no avisa los huecos (captura 18); «Ejemplo» abre «Nueva plantilla» (`/cronograma/catalogos/plantilla-nueva?ejemplo=1`).
- **Hallazgo mío que no vio nadie:** en Personas, el equipo Música dice «Sin canciones · Sin material» aunque «Alabanza», de Música, ya tiene 3 canciones. Para quien lee, se contradice con el Programa.
- **Ruido de la semilla, no de la app:** «Reunión cerrada hace 50 h», «Ensayo a 2 días», «Tarea con víspera» son nombres de prueba. En una iglesia real la lista de «Copiar» mostraría «Domingo», «Culto de jóvenes», etc.

## Mi opinión como tester

La medición del 17/12 no mintió: armar la lista de actividades es rápido y casi sin desplazamiento, y las tres lo reconocen. Pero «cargar el programa» para quien lo usa no termina en la lista: termina cuando la música está asignada y la iglesia lo ve bien. **Ese tramo, Personas y Publicar, no se tocó en el plan UI/UX** y es donde las tres bajan la nota a 5–6. Para alguien que nunca cargó nada, hoy no es más sencillo de punta a punta.

Lo que haría, en este orden:

1. **El cartel de publicar dice lo que falta** («Faltan responsables en 3 actividades y 1 puesto sin persona») y deja publicar igual; «No se avisará a nadie» explica cómo avisar. Es chico y es lo que más tranquiliza.
2. **El guardado se ve automático:** sacar «Guardar ahora» de la barra (o dejarlo solo cuando falla) y que el estado diga «Guardado» sin pasar por «Cambios sin guardar» durante esos 4 s.
3. **«Ejemplo» crea la reunión** con esas 6 actividades, sin pasar por el formulario de plantilla, y **«Copiar» se recomienda** cuando hay reuniones anteriores.
4. **Asignar desde la fila del programa:** tocar «Sin responsable» abre la hoja de asignar. Es el cambio más grande; antes, boceto.
5. **Palabras para quien es nuevo:** «borrador» → «sin publicar todavía», y que «Cobertura baja» o «Vacante» lleven el botón de qué hacer.

## Lo que no se comprobó

- Ninguna persona real: son simulaciones a partir de capturas. Sirven para encontrar dudas probables, no para medir tiempos.
- No se capturó la hoja de «+ Asignar» persona en el puesto (el automatismo no llegó al botón); el asignar en 3 toques se midió el 12/12.
- Celular real, lector de pantalla, modo oscuro.
- Datos que quedaron en la base local: reuniones «Domingo de prueba» (10/01), «Domingo 17» (17/01) y «Domingo 24» (24/01, publicada), ficticias.
