# Por rol: app anterior y copia «Simplificar por rol»

- **Objetivo:** ver, rol por rol, cómo se arma y se vive una reunión en la app publicada («Antes») y en la copia de prueba («Ahora»).
- **Roles:** Coordinación (quien arma la reunión: Programa o Admin), Responsable de equipo, Integrante.
- **Estado:** «Antes» = app publicada (`main`, 2f9b3ac). «Ahora» = copia de prueba, rama `feat/simplificar-por-rol`, **sin adoptar**.
- **Fuente:** recorridos de las personas simuladas del 20/12/2026 (`pasos.log` con los rótulos tocados) y el código de las dos versiones: `src/app/(interno)/bandeja/`, `src/components/meeting/positions-*.tsx`, `src/app/(interno)/mi-area/equipo/page.tsx`, `src/components/inicio/assignment-card.tsx`, `src/components/live/live-console.tsx`, `src/app/(interno)/cronograma/[id]/cierre/page.tsx`, migraciones de feedback (`20261016192255`) y de correos (`20270205100000`).

Leyenda: los rótulos entre «» son los de la pantalla. **★** marca lo que cambia en la copia. Lo que no lleva ★ es igual en las dos.

## 1. Coordinación arma la reunión

```mermaid
flowchart TD
  A(["Inicio"]) -->|"toca «Crear reunión»"| B{"¿De dónde parte?"}
  B -->|"«Copiar una reunión»"| C["Elige la reunión, la fecha y el nombre → «Crear copia»"]
  B -->|"«En blanco»"| D["Fecha → «Siguiente» → equipos → nombre → «Crear borrador»"]
  B -->|"«Ejemplo «Culto dominical»»"| X["Lleva a «Nueva plantilla»: no crea la reunión"]
  C --> E["Editor: «Programa» con sus actividades"]
  D --> E
  E --> F{"¿Hay mensaje?"}
  F -->|"Antes"| G["«Mensaje» → «Más» → «Recursos y enlaces» → «+ Pegar un enlace»"]
  F -->|"★ Ahora"| H["«Mensaje» → «+ Nuevo mensaje»: título, predicador y diapositivas juntos"]
  H --> H2["★ Casilla «Pasar las diapositivas a Multimedia»"]
  G --> I["«Personas»: ver flujo 2"]
  H2 --> I
  I --> J["«Publicar» (o «Publicar igual» si faltan cosas)"]
  J --> K{"¿Puede publicar?"}
  K -->|"sí"| L[["Avisa a las personas asignadas: «Se avisará a N personas»"]]
  K -->|"no"| M["«Enviar a revisión»"]
  M --> N["Quien publica: «Aprobar cambio». Antes desde «Avisos», ★ ahora desde la Bandeja"]
  L --> Z((("Reunión publicada")))
  N --> Z
```

- El aviso de publicar no dice a quiénes avisa, en ninguna de las dos.
- El ejemplo «Culto dominical» desvía a crear una plantilla, en las dos.
- Copiar una reunión es el camino corto: unos 16 toques con experiencia, contra unos 64 armándola a mano.

## 2. Coordinación carga las personas y pide cosas

```mermaid
flowchart TD
  A(["Reunión en borrador"]) -->|"toca «Personas»"| B{"¿Quién completa el puesto?"}
  B -->|"lo completa ella"| C["Puesto → «Elegir» → persona → «Asignar»"]
  B -->|"lo pide al equipo"| D["«Pedir a Sonido» o «Pedir Teclado»"]
  D --> D2[["El responsable del equipo lo recibe para completar"]]
  B -->|"quiere saber quién puede"| E["«Preguntar a N personas»"]
  E --> E2["★ La tarjeta dice «Ya se le preguntó a su gente» (antes: «No preguntó todavía»)"]
  A --> F{"¿Necesita algo de un equipo?"}
  F -->|"Antes"| G["«Más» → «Notas y pedidos» → «+ Nota» o «+ Pedido»"]
  F -->|"★ Ahora"| H["«Bandeja» → «+ Nuevo» → «Una nota» o «Un pedido»"]
  G --> I["Elige reunión y equipo → «Enviar»"]
  H --> I
  I --> J{"¿Contestaron?"}
  J -->|"Antes"| K["La respuesta llega a «Avisos» (campana) y a «Notas y pedidos»"]
  J -->|"★ Ahora"| L["La respuesta llega a «Bandeja › Leer»; lo enviado queda en «Enviado»"]
  C --> Z((("Persona asignada: le llega el pedido de confirmar")))
```

- Asignar personas, pedir al equipo y preguntar quién puede es la misma pantalla en las dos versiones.
- Lo que cambia es dónde se escriben y se leen las notas y los pedidos: un solo lugar, la Bandeja.

## 3. Responsable de equipo carga a su gente y responde

```mermaid
flowchart TD
  A(["Le llega un pedido de puestos o un aviso"]) --> B{"¿Dónde lo ve?"}
  B -->|"Antes"| B1["«Responder», «Avisos» (campana) y «Notas y pedidos», separados"]
  B -->|"★ Ahora"| B2["«Bandeja › Responder», con un solo número"]
  B1 --> C["Reunión → «Personas» → puesto → «Elegir»"]
  B2 --> C
  C --> D{"¿Ya sabe quién va?"}
  D -->|"sí"| E["Persona → «Asignar»"]
  D -->|"no"| F["«Preguntar quién puede» → a todos o «Consultar a esta formación»"]
  F --> E
  E --> G[["A la persona le llega el pedido de confirmar"]]
  G --> H{"¿Qué contestó?"}
  H -->|"«Confirmar»"| I((("Puesto cubierto")))
  H -->|"«No puedo»"| J["Antes: lo ve en «Responder». ★ Ahora: «Sergio no puede · Reemplazar» en la Bandeja"]
  J -->|"toca «Reemplazar»"| C
  B2 --> K["★ «Usar una formación» desde «Equipo»"]
  K --> E
```

- Asignar, preguntar quién puede y reemplazar usan la misma pantalla en las dos.
- Cambia dónde se entera: antes en tres lugares, ahora en uno.

## 4. Responsable pregunta quién puede y quién no

> **No existe un pedido mensual, en ninguna de las dos versiones.** Se pregunta **por fecha** (un domingo por vez, o «Otra fecha»). Cada integrante, por su cuenta, puede marcar en un calendario los «Días que puedo servir» del mes.

```mermaid
flowchart TD
  A(["Más › «Equipo» › «Disponibilidad»"]) --> B{"¿A quién pregunta?"}
  B -->|"a todos"| C["«Consultar a todo el equipo»"]
  B -->|"a un grupo"| D["Formación → «Consultar a esta formación»"]
  B -->|"a una persona"| E["En su fila: «Consultar si puede el domingo»"]
  C --> F["Elige el domingo, o «Otra fecha» → «Consultar»"]
  D --> F
  E --> F
  F --> G[["Cada integrante recibe «¿Podés el dom 27/12?» en Inicio"]]
  G --> H{"¿Qué contesta?"}
  H -->|"«Puedo»"| I["Disponible"]
  H -->|"«No puedo»"| J["No disponible"]
  H -->|"no contesta"| K["Sin responder (no es «No puede»)"]
  I --> L["El responsable ve «Disponibles N · Sin responder N · No disponibles N» por fecha"]
  J --> L
  K --> L
  L -->|"repite para cada domingo del mes"| F
```

- Este flujo es igual en las dos versiones.
- Lo único que cambia para el integrante es dónde ve la pregunta: además de Inicio, en la Bandeja (★) en lugar de «Responder › Disponibilidad».

## 5. Integrante recibe lo pedido y contesta

```mermaid
flowchart TD
  A(["Lo asignan en una reunión publicada"]) --> B[["Aviso en la app y correo"]]
  B --> C{"¿Dónde lo ve?"}
  C -->|"Antes"| C1["Inicio «Te falta responder» → «Responder» lleva a la pantalla Responder"]
  C -->|"★ Ahora"| C2["Inicio «Te falta responder» → «Responder» abre esa reunión en la Bandeja"]
  C1 --> D{"¿Puede ir?"}
  C2 --> D
  D -->|"«Confirmar»"| E["«¿Confirmás que vas?» → «Sí, confirmo»"]
  D -->|"«No puedo»"| F["«¿Confirmás que no podés?» → «Sí, confirmo»"]
  D -->|"«Aún no lo sé»"| G["Queda pendiente"]
  F --> H[["Su responsable recibe «No puede · Reemplazar»"]]
  E --> I(["Confirmado"])
  I -->|"después no puede"| J["★ «Ya no puedo»: el cartel dice «Dejás: Monitores · Sonido.»"]
  J --> H
  H --> K{"¿Cambia de idea?"}
  K -->|"Antes"| K1["«Responder» → «Confirmar» (2 toques)"]
  K -->|"★ Ahora"| K2["«Cambiar respuesta» → abre «Ya contestaste» → «Confirmar» (unos 4 toques)"]
```

- «Ya no puedo» deja el puesto, pero las actividades de esa misma reunión siguen confirmadas. Pasa en las dos versiones y está para decidir.
- Las preguntas «¿Podés el dom …?» se contestan con «Puedo» o «No puedo», en Inicio.

## 6. Antes, durante y al cerrar la reunión

### Coordinación

```mermaid
flowchart TD
  subgraph ANTES["Antes"]
    A1["Revisa «0 de 6 confirmados» y los puestos sin cubrir en «Personas»"]
    A2["Antes: respuestas en «Responder» y «Avisos». ★ Ahora: todo en la Bandeja"]
    A3["Multimedia ya tiene las diapositivas si marcó la casilla ★"]
  end
  subgraph DURANTE["Durante"]
    D1["«En vivo» → «Iniciar reunión» → «Confirmar inicio»"]
    D2["«Siguiente: actividad» a medida que avanza"]
    D3["Si tiene que irse: «Más acciones» → «Ceder el control»"]
  end
  subgraph CIERRE["Al cerrar"]
    C1["«Cerrar reunión»: casilla + «Cerrar reunión definitivamente»"]
    C2[["A los 10 minutos se pide la opinión de los que participaron"]]
    C3["Pestaña «Cierre» de la reunión: resumen; el feedback lo lee Administración"]
  end
  ANTES --> DURANTE --> CIERRE
```

### Responsable de equipo

```mermaid
flowchart TD
  subgraph ANTES["Antes"]
    A1["Completa los puestos y pregunta por fecha quién puede"]
    A2["Resuelve los «No puede» con «Reemplazar»: antes desde «Responder», ★ ahora desde la Bandeja"]
    A3["Contesta pedidos y notas: antes en «Notas y pedidos», ★ ahora en la Bandeja"]
  end
  subgraph DURANTE["Durante"]
    D1["Mira «En vivo» («Solo ver») salvo que le cedan el control"]
    D2["Notas del momento: antes en «Avisos», ★ ahora en «Bandeja › Leer»"]
  end
  subgraph CIERRE["Al cerrar"]
    C1["Pestaña «Cierre»: ve el resumen de su equipo"]
    C2["Contesta su propia opinión, si participó"]
  end
  ANTES --> DURANTE --> CIERRE
```

### Integrante

```mermaid
flowchart TD
  subgraph ANTES["Antes"]
    A1["Confirma o dice que no puede (flujo 5)"]
    A2["«Material»: letras, «Copiar letra», «Descargar para ProPresenter»"]
    A3["★ Multimedia: el enlace de las diapositivas del mensaje en «Material»"]
    A4["Música: el setlist en la pestaña «Música»"]
  end
  subgraph DURANTE["Durante"]
    D1["«En vivo» en modo «Solo ver»: qué actividad sigue"]
  end
  subgraph CIERRE["Al cerrar"]
    C1[["A los 10 minutos le piden su opinión (app y correo)"]]
    C2["Antes: «Responder › Feedback». ★ Ahora: tarjeta en «Bandeja › Responder»"]
  end
  ANTES --> DURANTE --> CIERRE
```

## Notas

- **Permisos:** asignar en un equipo lo hace su Responsable o quien planifica; publicar lo hace quien tiene ese permiso (los demás envían a revisión); operar el vivo, quien lo inicia o recibe el control. El feedback de la reunión lo lee Administración; el Responsable ve el resumen de su equipo.
- **Correo:** asignación, cambio de horario, quitar la asignación, el «No puede» que llega a quien planifica y el pedido de opinión también salen por correo. Es igual en las dos versiones.
- **Lo que no se probó en pantalla:** el «En vivo» y el «Cierre» de cada rol salen del código y del [flujo del vivo](en-vivo-operar-y-ceder.md); las personas simuladas no hicieron una reunión en vivo completa.
- **No existe en ninguna:** pedido mensual de disponibilidad, campo de versículo, teléfono de a quién llamar.
