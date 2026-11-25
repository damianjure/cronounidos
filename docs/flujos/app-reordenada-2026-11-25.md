# Crono reordenada con las decisiones del 25/11/2026

Esquema de cómo quedaría la app con las 13 decisiones del 25/11 (ver `docs/DECISIONS.md`), los recorridos por rol con toques y una revisión crítica de lo que hoy sobra.

- **Fuente:** el código de `main` leído el 25/11/2026 (56 pantallas en `src/app`, menú en `src/lib/nav.ts`, reunión en `src/lib/meeting-nav.ts`). No se recorrió en pantalla.
- **Toques:** estimados desde el código, no medidos con personas. La prueba de 5 tareas (`docs/producto/PRUEBA-USABILIDAD-5-TAREAS.md`) es la que los confirma.
- **Estado:** propuesta. Lo marcado ✂ (sacar), ⊕ (juntar) y ✎ (cambiar) **no está decidido** salvo que diga «decidido».
- **Revisado el 25/11/2026 contra el mapa de pantallas** (`docs/referencias/mapa-pantallas.md`, 66 rutas contando acceso, demo y públicas) y con `scripts/mapa/check.mjs`. Varias propuestas ya estaban decididas o construidas; se marcan abajo. Las pantallas que este doc no cubría están en la sección 6.

## 1. Opinión, sin vueltas

**La app es buena por dentro y pesada por fuera.** Lo que hace está bien pensado (permisos finos, avisos, vivo, disponibilidad por función). El problema es la superficie: 56 pantallas para un producto cuyo uso semanal se resume en cinco acciones (armar la reunión, formar los equipos, confirmar, ver la música, operar el vivo).

Tres señales concretas de sobredimensión:

1. **Un mismo concepto en varias pantallas.** Personas de la reunión en cuatro (`personas`, `puestos`, `participantes`, `participacion`). Calendario en dos (`calendario`, `cobertura`). Música en dos (`canciones`, `repertorio`). Contenidos en tres (`catalogos`, `contenidos`, `material`). Confirmar en dos (`respuestas`, `confirmaciones`). Vivo en dos rutas (`/en-vivo/[id]`, `/cronograma/[id]/en-vivo`). Directorio de personas en dos (`personas`, `administracion/personas`). *Revisión: Calendario/Cobertura (pestañas) y el directorio único ya estaban construidos; lo que quedaba eran rutas que solo redirigen.*
2. **Tres veces en esta revisión una función que «faltaba» ya existía** (calendario dentro de la app, invitaciones con acciones, «Compartir»). No falta construir: falta que se encuentre.
3. **El menú se decide con banderas cruzadas** (`producer`, `programStaff`, `member`, `coverage`, `responsible`) en `nav.ts`. Es difícil de razonar y de probar; cada rol nuevo lo complica más.

**Como PM:** el riesgo central sigue siendo el mismo: más de 270 migraciones y cero usuarios reales. Cada pantalla que se saca es una pantalla menos que explicar, probar y mantener.
**Como UX:** la persona no piensa en «Participación» versus «Participantes»: piensa en «¿quién viene el domingo?». Una pregunta, una pantalla.
**Como ingeniería:** juntar pantallas baja el código, los tests E2E y los permisos a revisar. Con la regla de simplificar (sin uso real) es el momento más barato que va a haber.

## 2. Esquema de la app reordenada

### Menú por rol

Barra de abajo: hasta 4 entradas más «Más». En día de reunión, «En vivo» reemplaza a la última para quien opera.

| Rol | Barra de abajo | En «Más» |
|---|---|---|
| Integrante | Inicio · Avisos · Mi servicio · Más | Recursos · Calendario · Notas · Cuenta |
| Responsable de equipo | Inicio · Avisos · Equipo · Más | Mi servicio · Recursos · Calendario · Notas y pedidos · Personas · Cuenta |
| Coordinador de reunión | Inicio · Avisos · Crono · Más | Recursos · Calendario · Personas · Notas y pedidos · Mi servicio · Cuenta |
| Pastor | Inicio · Avisos · Pedidos · Más | Crono · Recursos · Calendario · Cuenta |
| Administración | igual que Coordinador | + Administración |

*Revisión: el acceso de Pastor se combina con cualquier rol (`src/lib/area-roles.ts:76`); la barra de Pastor es para quien solo es Pastor (en discusión, punto 16). Quien tiene varios roles ya recibe hoy la barra del rol más alto y en «Más» la suma (`src/lib/nav.ts:167`).*

*Actualizado el 25/11/2026: «Música» sale de la barra (decidido); la reemplaza «Recursos» en «Más» y, en la reunión, Música y Material según el equipo.*

Cambios frente a hoy:
- **«Mi servicio»** (decidido) entra a la barra del Integrante: hoy su barra tiene «Mi equipo» y «Calendario», que son dos lugares para lo mismo.
- **«Recursos»** (decidido) en «Más» junta Canciones, Materiales y Contenidos; la música y el material del domingo se abren desde la reunión, según el equipo.
- ✂ **«Próxima»** en «Más» (Programa/Admin): la tarjeta «Ahora» de Inicio ya lleva a la próxima reunión.
- **«Calendario»** es una sola entrada para todos; quien coordina ve además la capa de cobertura y abajo las tarjetas «Mi calendario» y «Calendario de la iglesia» (decidido).
- **Pastor** tiene «Pedidos» en la barra: es su tarea más concreta (además entra en «Ahora», decidido).
- ✎ **El menú sale de una tabla rol → entradas**, no de banderas cruzadas.

```mermaid
flowchart TD
  I[Inicio · «Ahora»] --> TT[Te toca: Confirmar / No puedo ★]
  I --> PD[Pedidos sin responder ★]
  I --> EQ[Completar equipo]
  AV[Avisos] --> C1[Confirmar]
  AV --> D1[Consultas de disponibilidad]
  AV --> F1[Feedback]
  MS[Mi servicio ★] --> MF[Mis fechas]
  MS --> MD[Disponibilidad]
  MS --> MFU[Funciones]
  MU[Recursos ★ en Más] --> CA[Canciones → ficha ★]
  MU --> MAT[Materiales]
  CR[Crono] --> NR[Nueva reunión en 3 preguntas ★]
  CR --> RE[Reunión]
  RE --> PREP[Preparar: Programa · Personas]
  RE --> CON[Música y Material según tu equipo ★]
  RE --> VIVO[En vivo]
  RE --> CIE[Cierre]
```

### Inicio

Sin cambios de estructura; cambia el orden y lo que cuenta «Ahora» (decidido):
1. En vivo.
2. **Tu asignación** o invitaciones, y **pedidos** sin responder.
3. Completar el equipo (Responsable), con el estado «Listo / Armando / Sin empezar».
4. Preparar (Coordinador): la próxima reunión con la lista Programa · Personas · Publicar.

Debajo siguen «Para vos» y «Tus próximas fechas»; el resto ya va plegado.

### La reunión

Hoy: pestañas Preparar · En vivo · Cierre, y dentro de Preparar, Programa · Personas. Esa estructura está bien; lo que sobra es lo que cuelga de ella.

- **Arriba de todo, «Te toca»** si la persona está asignada (decidido).
- **Lista de pasos fija** para quien coordina: Programa · Personas · Publicar, con su estado (decidido).
- ⊕ **Personas** junta `puestos`, `participantes`, `personas` y `/confirmaciones` en una sola pantalla con secciones: arriba el resumen Confirman · Pendientes · No pueden y el estado por equipo; debajo los puestos por equipo; al final los participantes que no son equipos (decidido).
- ⊕ **Cierre** junta `cierre`, `resumen` y `participacion`; el Responsable ve el resumen de su equipo (decidido).
- ✎ **«Enviar una observación»**: ya estaba decidido (16/11) que se envía desde En vivo; las recibidas se leen en Cierre. La pantalla `observacion` pasa a una hoja.
- `cronograma/[id]/equipos/[teamId]` (notas y responsables del equipo en la reunión, el «Contenido por equipo» del wireframe del 16/11) queda dentro de Personas. *No estaba en la versión anterior de este doc.*
- Las dos vistas del vivo quedan: seguir (`/cronograma/[id]/en-vivo`) y operar (`/en-vivo/[id]`).
- `ver` (vista de solo lectura del programa) queda: es lo que ve quien no edita.

### Recursos y contenido de la reunión

- **En la reunión** (decidido): pestañas **Música** y **Material** solo si un equipo de la persona tiene algo ahí; con varios equipos, las dos, primero la de su función principal.
- **«Recursos»** en «Más» (decidido): **Canciones** (ficha con Letra · Acordes · Video · Historial), **Materiales** (Canva, archivos, enlaces) y **Contenidos reutilizables** (quien coordina).

### Mi servicio, Equipo y Personas

- **Mi servicio** (decidido): Mis fechas · Disponibilidad · Funciones. ✂ `disponibilidad` deja de ser pantalla aparte.
- **Equipo** (Responsable): integrantes, formaciones y «Consultar a esta formación» (decidido), invitaciones con QR (decidido). ⊕ `disponibilidad/equipo` pasa a ser una pestaña de Equipo.
- **Personas**: un solo directorio ya construido («Personas y equipos», 16/11); se borran las rutas viejas que redirigen (decidido).

## 3. Recorridos por rol

Toques desde que se abre la app, estimados desde el código. «Hoy» sale de los flujos del 24/11 (`docs/flujos/README.md`) o del menú actual.

| Rol | Tarea | Hoy | Después | Qué lo cambia |
|---|---|---|---|---|
| Integrante | Confirmar su asignación | 1 | 1 | Igual en Inicio; también 1 desde la reunión («Te toca») |
| Integrante | Decir «No puedo» y proponer reemplazo | ~5 | 2 | Hoja en el mismo lugar |
| Integrante | Marcar sus días disponibles | 3–4 (Más → Disponibilidad) | 2–3 (Mi servicio → Disponibilidad) | Barra de abajo |
| Integrante | Ver la letra con acordes del domingo | 4 | 2–3 (Inicio o Crono → reunión → Música → canción) | Música dentro de la reunión según el equipo; acordes en la ficha |
| Integrante | Suscribir su calendario a Google | no se puede (solo descarga fija) | 3, una vez | Enlace privado |
| Responsable | Formar el equipo del domingo | N consultas, una por persona | 3 (Equipo → formación → Consultar) | Formaciones |
| Responsable | Avisar que el equipo está listo | no existe | 1 | «Equipo listo» |
| Responsable | Sumar a alguien que tiene enfrente | invitación por correo o enlace copiado | 3 (Equipo → Invitar → Mostrar QR) | QR |
| Coordinador | Crear la reunión semanal | formulario de ~8 campos + 4 selectores | 4–5 (Crono → Nueva → habitual → confirmar → equipos) | 3 preguntas |
| Coordinador | Saber si está todo cubierto | entrar a Puestos y recorrer | 1–2 (Inicio o Personas, arriba) | Resumen y estado por equipo |
| Pastor | Responder un pedido (por ejemplo versículos) | 4–5 (Más → Notas y pedidos → Pedidos → pedido) | 2 («Ahora» → pedido) | Pedidos en «Ahora» y en la barra |
| Administración | Sumar a un Responsable en persona | Admin lo nombra desde la ficha | 3 (Equipo → Invitar → QR con rol) | QR con rol por debajo del propio |
| Persona nueva | Entrar con QR | — | escanear → crear cuenta → Inicio | QR |

**Lo que sigue trabado aunque se haga todo:**
- **Encontrar dónde está cada cosa la primera vez.** Ninguna decisión de hoy cubre el primer uso por rol; queda como hipótesis hasta la prueba con personas.
- **El vivo** no se tocó: sigue siendo la pantalla más compleja (`live-console.tsx`, 2092 líneas) y nadie lo probó con dos personas.

## 4. Qué sacaría, juntaría o cambiaría además

Ordenado por lo que más simplifica. **Ninguno está decidido.** «A verificar» quiere decir que no lo confirmé en el código.

### ✂ Sacar
1. **`/confirmaciones`** — *decidido el 25/11/2026: se junta con «Personas» de la reunión.* No duplica Avisos → Confirmar (corregido): es el tablero de respuestas de quien arma el equipo.
2. **`/en-vivo/[id]`** — *revisado el 25/11/2026: no se saca.* No es duplicada: es la consola para operar; `/cronograma/[id]/en-vivo` es la vista para seguir. Se mueve bajo la reunión solo si algún día se toca el vivo.
3. **«Próxima»** del menú — *decidido el 25/11/2026: se saca.* La cubren «Ahora» y Crono.
4. **`demo/*`** — *decidido el 25/11/2026: se ocultan en producción, no se borran* (9 pruebas E2E del editor dependen de `demo/editor`).
5. **Restos del rol «Producción»** — *decidido el 25/11/2026: se sacan de la app y de los datos; queda solo el valor del tipo en la base.* Hallazgo: la ficha de acceso todavía ofrecía asignarlo sin efecto.
6. **`meeting_groups`** — *revisado el 25/11/2026: no se saca.* Se usa en «Participantes» para grupos que participan de un bloque (coro, quinteto). No es lo mismo que las formaciones del Responsable (personas que sirven en un equipo).

### ⊕ Juntar
7. **Personas de la reunión**: cuatro pantallas en una (sección 2) — *decidido el 25/11/2026: Participación va a Cierre; el Coordinador carga equipos sin Responsable, participantes e invitados (ver DECISIONS).*
8. **Cierre + Resumen** en una — *decidido el 25/11/2026: una sola pantalla; el Responsable ve el resumen de su equipo (ver DECISIONS).*
9. **Calendario + Cobertura** en una, con capa según el rol — *ya estaba decidido (16/11) y construido; el 25/11/2026 el menú pasa a decir «Calendario» para todos (ver DECISIONS).*
10. **Catálogos + Contenidos** en una — *decidido el 25/11/2026: no se juntan; Catálogos pasa a «Ajustes de reuniones» en Crono (ver DECISIONS).* Y revisar **Material** (`material/[id]`): tres nombres para «cosas que se reusan o se adjuntan». Propuesta: **Contenidos** (lo que se reusa) y el material de cada reunión dentro de la reunión.
11. **Los dos directorios de personas** en uno — *ya construido; el 25/11/2026 se decide borrar las rutas que solo redirigen (ver DECISIONS).*
12. **`configuracion` + `cuenta`** — *ya es una sola «Cuenta»; las rutas viejas se borran (ver DECISIONS).*
13. **Ensayos como tipo de reunión** — *decidido el 25/11/2026: se unifican (ver DECISIONS).*: hoy es un módulo aparte (`ensayos`, `ensayos/nuevo`, `ensayos/[id]`) con su propia invitación. Un ensayo es una reunión con otro tipo y sin público. Es la simplificación más grande de la lista y **necesita tu decisión**: depende de qué tiene el ensayo que la reunión no tenga.

### ✎ Cambiar
14. **Nombres** — *25/11/2026: campana «Notificaciones» (decidido el 20/11); solo el rol pasa a «Coordinación», la pestaña «Programa» de la reunión queda (ver DECISIONS).*
15. **«No tenés acceso»** — *decidido el 25/11/2026: 404 si no existe o es de otra iglesia; «No tenés acceso» sin permiso; «No se pudo cargar» ante fallas (ver DECISIONS).*
16. **Menú desde una tabla por rol** en `nav.ts` (sección 2) — *decidido el 25/11/2026; Pastor solo tiene su barra, combinado usa la del otro rol (ver DECISIONS).*
17. **Partir los archivos gigantes** cuando se toquen: `live-console.tsx` (2092 líneas), `meeting-editor.tsx` (1401), `inicio/page.tsx` (1281), `detail-panel.tsx` (958), `puestos/page.tsx` (905). No como tarea propia: al construir cada decisión, el bloque nuevo va en un componente aparte y lo viejo que se reemplaza se borra.

### Cuánto achica

Si se hace lo de las secciones ✂ y ⊕ (sin Ensayos), pasan de 56 a unas **44 pantallas**, el menú de «Más» baja de hasta 11 entradas a 5 o 6, y la reunión deja de tener 12 subpantallas para tener 6 (programa, vista, personas, compartir, vivo, cierre).

## 5. Qué sigue

1. Revisar este esquema y decidir los puntos de la sección 4 (sobre todo Ensayos y Material).
2. Recién después: la disposición visual tomada de Tecnoiglesia (bloques, chips, pestañas) y, al final, los tokens.
3. El plan de construcción, en tandas con archivos disjuntos.

## 6. Pantallas que la versión anterior no cubría (revisión del 25/11/2026)

Salen de cruzar el doc con el mapa de pantallas. Las de acceso (`ingresar`, `registro`, `recuperar`, `confirmar-enlace`, `actualizar-clave`, `completar-perfil`, `pendiente`, `salida`), las públicas (`/`, `reuniones/[id]`) e `inicio`, `mi-area`, `cronograma/nueva` y `compartir` ya están cubiertas por otras secciones o no cambian.

**Sin decidir:**
1. **`notas`, `notas/[id]` y `pedidos`** — *ya decidido (16/11, L927) y construido: «Entre equipos», una pantalla con pestañas Notas · Pedidos (`entre-equipos-tabs.tsx`). La barra del Pastor abre la pestaña Pedidos.*
2. **`avisos` (la campana)**: se renombra «Notificaciones» (decidido). No cambia de lugar.
3. **`feedback` y `feedback/admin`** — *decidido el 25/11/2026: sección de Cierre solo para Administración; se borran las dos rutas (ver DECISIONS).*
4. **`administracion/reportes`, `historial` y `diagnostico`** — *ya construido: una pantalla con pestañas (`AdminTabs`); el Responsable ve Historial de su equipo. Solo se borra la raíz `/administracion`, que redirige (decidido).*
5. **`mas`**: es la pantalla «Más» del celular; cambia con la tabla del menú (punto 16).
6. **`unirse`** — *verificado: si el canje falla, el código vuelve a la dirección (`src/app/unirse/actions.ts:50`), pero es el mismo código que ya traía el enlace (`?t=`); no expone nada nuevo. Sin cambio. El QR usa esta misma entrada.*

**Hallazgos de seguridad del mapa, a verificar al construir:** `actualizar-clave` y las páginas de demo las ve una cuenta pendiente; varias pantallas de la reunión dan 404 ante cualquier falla (lo cubre la decisión del punto 15).

**Recuento:** las cuentas de «Cuánto achica» (56 → 44) se hicieron sin las pantallas de esta sección; se rehacen cuando se decidan 1, 3 y 4.
