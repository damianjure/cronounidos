# Plan: la experiencia de cada rol

**Estado al 21/12/2026:** etapas 1 a 6 publicadas el 14/12/2026 (#441, con el correo encendido); paleta y pantallas A a P aprobadas el 13/12/2026 ([DECISIONS.md](DECISIONS.md)). Abierta solo la etapa 7, «Probar con tres personas»: es el único lugar para esa prueba; [PLAN-ARMAR-REUNION.md](PLAN-ARMAR-REUNION.md) (recorrido a 360 px con toques medidos), [PLAN-REORDENAR-APP.md](archivo/PLAN-REORDENAR-APP.md) y [PLAN-REPASO-CELULAR-ROLES.md](archivo/PLAN-REPASO-CELULAR-ROLES.md) apuntan acá y no la repiten.

Junta tres cosas: la revisión de UX por rol ([PENDIENTES.md](PENDIENTES.md)), lo que sirve del plan externo «Plan de gestión y operación» y de sus wireframes (13/12/2026), y la paleta «Grafito y Ciruela». Pantallas: [bocetos por rol](wireframes/ux-por-rol/README.md), letras A a P.

## Criterio

1. **Primero que no mienta, después que sea cómoda.** Una pantalla linda que dice «Pueden» de quien dijo que no puede es peor que una fea.
2. **Cada rol resuelve lo suyo donde entra.** El Integrante en Inicio, el Responsable en «Equipo», quien arma en la reunión.
3. **Siempre se ve qué va a pasar y qué pasó.** Antes de crear o asignar, la consecuencia; después, el resultado. Si algo falla, se dice y no se pierde lo escrito.
4. **Todo o nada antes que recuperar.** Es preferible que una operación no deje nada a medias que sumar una pantalla para arreglarlo.
5. **Pruebas según el riesgo.** Cada etapa prueba lo que cambia. El recorrido en celular real va al final de la etapa 4, de la 5 y en la 7, no en cada cambio.

## Etapas

### 1 · Los tres errores

**Publicada el 14/12/2026** con su migración `20270202100000`. No dependen de la paleta. Son tres cambios separados, cada uno con su prueba que hoy falla.

**1a. Disponibilidad por equipo** (bocetos B y D). `canSaid` y `offered` en `src/lib/staffing/board.ts` son globales; pasan a ser por equipo. El grupo y el texto de la fila salen de una sola decisión en `assign-list.ts`:

| Lo que se sabe de la persona, en ese equipo y ese día | Grupo | Texto |
| --- | --- | --- |
| Ausencia cargada | No pueden | Cargó una ausencia |
| Contestó «no puedo» | No pueden | Dijo que no puede |
| Contestó «puedo» | Pueden | Dijo que puede |
| No contestó, pero ofreció el día | Pueden | Ofreció este día |
| Nada | Sin respuesta | (vacío) |
| Falló la lectura | Equipo, sin grupos | «Disponibilidad sin comprobar» y «Reintentar» |

- [x] Una respuesta de Música no cambia lo que se ve en Multimedia.
- [x] Un «no puedo» del equipo gana sobre un día ofrecido en general.
- [x] Si falla la lectura, no aparecen «Pueden», «Sin respuesta» ni «No pueden».
- [x] La hoja dice cómo queda la persona: «Queda confirmado: ya dijo que puede.» o «Le falta confirmar.». Ya es así en la base (`confirm_if_available`); falta decirlo.

**1b. Crear la reunión entera** (boceto J). Una sola función de base crea la reunión, copia las tareas y guarda los equipos, en ese orden. Antecedente: `create_usual_meeting_series` ya lo hace para las series.

- [x] Si falla cualquier paso, no queda ninguna reunión, el formulario conserva lo elegido y lo dice.
- [x] Con un identificador por intento, dos toques o una respuesta perdida crean una sola reunión.
- [x] Las cuatro formas de empezar y «Repetir cada semana» siguen igual.
- [x] Revisión de permisos con `rls-reviewer`. La migración se aplica al Supabase real solo con el OK del propietario.

**1c. Cargar varias sin perder filas** (bocetos K y L). `bulk-people-form.tsx` y `bulk-people.ts`.

- [x] Con 20 filas, 17 válidas, 2 para corregir y 1 que falla al guardar, quedan exactamente esas 3, editables.
- [x] Reintentar no vuelve a crear las 17.
- [x] Nombre y apellido se corrigen por separado («María del Carmen» / «Pérez»).
- [x] «Ya está cargada» ofrece usar esa persona o decir que es otra. Nunca se duplica en silencio.

### 2 · Color

**Aprobada el 13/12/2026** la versión ajustada ([DECISIONS.md](DECISIONS.md), «Paleta «Grafito y Ciruela», ajustada»).

Va antes que las pantallas para revisarlas una sola vez con los colores definitivos. Es un cambio de valores en `src/app/tokens.css`, su espejo `src/lib/design-tokens.ts`, las pruebas de contraste y `DESIGN.md`; no cambia componentes.

«Grafito y Ciruela» con estos ajustes, medidos el 13/12/2026:

| Ajuste | Motivo |
| --- | --- |
| Fondo claro `#ebeef2` y tarjeta `#f8f9fb` (venían `#e2e6eb` y `#f0f2f5`) | Directo sobre el fondo, «Confirmado» daba 4,29:1 y los equipos hasta 4,21:1. Con el ajuste, de 4,53:1 para arriba |
| Rojo oscuro `#fd736a` (hoy `#ff9b94`) | Con el ciruela claro del tema oscuro, la distancia entre botón y error bajaba de 0,23 a 0,08 (OKLab). Con el ajuste, 0,14 |
| Tarjeta destacada en ciruela oscuro | La propuesta no la define y hoy es azul marino |
| Pestañas con subrayado, como hoy | Rellenas compiten con el único botón principal |
| Título de sección 18/800 y aire 12/8/20, como hoy | Decididos el 10/12/2026; la propuesta traía 20 y 24 |

- [x] Completar lo que la propuesta no define: caras, tonos de equipo, carga, «Sigue» del vivo y marca.
- [x] Mirar Música (rosa) junto al ciruela: es el par de equipo y botón más cercano. Es menos parecido que el azul de hoy con el equipo azul, así que no bloquea.
- [x] Contraste AA en claro y oscuro, y el vivo, que es siempre oscuro.

### 3 · Integrante: contestar en Inicio

Bocetos M a P. Es lo que más personas usan.

- [x] «Confirmar», «No puedo» y «Aún no lo sé» en la tarjeta de Inicio, con la misma pregunta de confirmación de hoy.
- [x] Después de confirmar, la tarjeta muestra la nota, el programa y el material.
- [x] Las consultas «¿Podés el dom 27/12?» se contestan en Inicio y avisan que «Puedo» puede dejar un puesto confirmado.
- [x] Al cambiar la fecha se ve la anterior, la nueva y por qué vuelve a contestar. Antes de construir, comprobar de dónde se lee la fecha anterior publicada.
- [x] Inicio y «Responder» muestran siempre lo mismo. Si falla al guardar, queda la respuesta anterior y se puede reintentar.

### 4 · Responsable: «Equipo» abre lo que falta

Bocetos A a E.

- [x] La barra abre la próxima reunión del equipo, con «Por resolver», «Esperando respuesta» y «Confirmados». Personas, Disponibilidad y Formaciones quedan debajo.
- [x] Asignar y reemplazar sin salir de la pantalla: puesto, persona y «Asignar».
- [x] «3 de 6 confirmados» usa la cuenta y los colores de cobertura de siempre. Quien falta confirmar no cuenta como cubierto.
- [x] «Mi equipo» y «Equipo» pasan a ser una sola pantalla; los enlaces viejos siguen llegando.

### 5 · Quien arma la reunión

Bocetos F a I y la barra.

- [x] Lo que falta, en Inicio y arriba de la reunión. Cada línea abre el puesto o la tarea, y al volver se sigue donde estaba.
- [x] «Se va a crear» antes de «Crear borrador»: actividades, minutos, equipos, puestos y personas.
- [x] Si ya existe una ese día, la pregunta reemplaza a «Crear borrador».
- [x] «Reuniones» en la barra del Integrante de Coordinación, y la palabra entera en vez de «Reus».

### 6 · Correo

No toca estas pantallas, así que puede avanzar en paralelo desde la etapa 3. **Tiene que estar antes de invitar a todos:** sin correo, nadie se entera de que le toca si no abre la app.

- [x] Cuatro avisos, reusando la cola del feedback: te asignaron, cambió la fecha u hora, te sacaron y, para quien planifica, alguien se bajó.
- [x] Quinto aviso (propietario, 14/12/2026): se canceló la reunión, a quien tenía un puesto publicado.
- [x] Solo datos publicados; un borrador nunca manda su fecha.
- [x] Un envío por hecho, versión, persona y canal: correr la cola dos veces no repite nada.
- [x] Los permisos se miran al enviar. Si el correo falla, queda el aviso en la campana.
- [x] Al mover la fecha se cancelan los recordatorios de la anterior y salen los de la nueva (hoy no vuelven a salir a quien ya lo recibió).

### 7 · Probar con tres personas

- [ ] Un Integrante, un Responsable y alguien de Coordinación, en sus celulares y sin ayuda. Anotar dónde dudan.
- [ ] Medir cuánto tarda en abrir Personas y Programa con 1, 3 y 6 equipos. Se optimiza solo lo que se note.
- [ ] Preguntar si necesitan hora de llegada y si arman los programas en WhatsApp o Docs.

## Qué se descartó del plan externo

- **Recuperar un borrador a medias.** Se prefiere no crearlo (1b).
- **Entrar por Personas de la reunión para el Responsable.** Deja su botón de la barra abriendo lo menos urgente.
- **«Quedó pendiente de confirmar» siempre, después de asignar.** En Crono, quien ya dijo que puede queda confirmado.
- **«Últimos 30 días».** El propietario aprobó «N veces este mes» el 13/12/2026.
- **Metas de 30 % y 100 ms.** Son números propuestos sin medición previa.
- **Canciones.** Guardar la búsqueda y la posición al volver es buena idea, para después de la etapa 7.

## Lo que decidió el propietario (13/12/2026)

1. Los bocetos A a P, aprobados.
2. La paleta, «Ciruela ajustada».
3. «Equipo» deja de abrir la lista de personas (cambia lo decidido el 25/11/2026).
4. «Reuniones» en la barra del Integrante de Coordinación (cambia el 25/11/2026) y en vez de «Reus» (cambia el 10/12/2026).

Lo aprobado se anota en `DECISIONS.md` y `DESIGN.md` en el mismo cambio que lo construye.
