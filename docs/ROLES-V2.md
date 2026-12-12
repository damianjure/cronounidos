# Roles y accesos de V2 — diagramas actualizados

Reemplaza los diagramas de la sección 11 del acta (ver [`producto/diagramas/crono-roles-2026-10-28/README.md`](producto/diagramas/crono-roles-2026-10-28/README.md), que quedan como histórico). Fuente: matriz de la sección 3 de [`V2-PLAN-ETAPA-1.md`](V2-PLAN-ETAPA-1.md) y lo implementado en las etapas 2, 3, 5, 8, 9, 10 y 11 (`odd/tasks/v2-e*.md`). Documenta; no autoriza permisos. Ante diferencia, mandan las migraciones y las pruebas de `tests/integration/v2-*.test.ts`. Revisado el 10/12/2026 con las decisiones de `DECISIONS.md › Documentos sin contradicciones — 10/12/2026`.

Regla de combinación (sin cambios): cada acceso vale en su ámbito y sumar accesos no amplía ninguno. Un permiso con equipo no cuenta cuando se consulta sin equipo.

## 1. Accesos y qué hacen

```mermaid
flowchart TD
  ADM["Administración<br/>(rol especial admin)<br/>administer global"]
  RP["Responsable de Programa<br/>(nivel responsible en Programa)"]
  IP["Integrante de Programa<br/>(nivel collaborator en Programa)"]
  RE["Responsable de equipo<br/>(responsible en su equipo)"]
  IE["Integrante de equipo<br/>(collaborator)"]
  PAS["Pastor<br/>(acceso propio, combinable)"]
  PUB["Público (anon)"]

  ADM -->|"todo; puede pertenecer a equipos"| TODO["Toda la organización"]
  RP -->|"plan, assign, edit_roles, confirm, read_people,<br/>read_content, operate_live, publish (globales)"| TODO
  RP -->|"crea equipos y nombra Responsables;<br/>gestiona facultades de equipos sin Responsable<br/>creados por Programa o autorizados por Administración"| EQ["Equipos"]
  IP -->|"plan, edit_schedule, read_people y read_content globales"| TODO
  IP -.->|"facultades individuales, globales: asignar puestos · confirmar · editar funciones · control del vivo"| TODO
  RE -->|"assign, edit_roles, confirm, read_people, read_content<br/>solo en su equipo; lee el borrador completo;<br/>crea ensayos; gestiona facultades de su equipo"| EQ
  IE -.->|"facultades que la persona tenga:<br/>asignar puestos · confirmar a otros · editar funciones · manejar integrantes del equipo;<br/>en Música y Multimedia carga contenido sin facultad (con registro y deshacer)"| EQ
  PAS -->|"read_agenda: lee lo publicado, el predicador oculto y los mensajes de reuniones generales; nunca el borrador"| LECT["Lectura"]
  PUB -->|"solo agenda publicada y «ahora»<br/>sin ensayos, sin hijas, sin notas"| PUBL["Pública"]
```

Trazo continuo = permiso por nivel. Trazo punteado = facultad individual, apagada por defecto, que da el Responsable del equipo (o Administración); la única excepción es la escritura de Música y Multimedia, que viene con el nivel. El Integrante además consulta el directorio de nombres de Personas, en solo lectura (`can_view_people`; DECISIONS 05/11/2026). El nivel «Observa» ya no existe (sus filas pasaron a Integrante, salvo las de Programa, que se borraron).

## 2. Combinaciones

| Quien es… | Obtiene | No obtiene |
| --- | --- | --- |
| Pastor + Integrante de equipo | Lectura de lo publicado y del predicador oculto, más las facultades que tenga en su equipo | El borrador (salvo el de los ensayos de su equipo, como Integrante); nada de Pastor amplía el equipo |
| Administración + Integrante de un equipo | `administer` global (ya incluye todo); aparece en la nómina del equipo | — |
| Responsable de equipo A + Integrante de equipo B | Responsable en A; en B solo sus facultades | Nada de A vale en B |
| Integrante de Programa | `plan`, `edit_schedule`, `read_people` y `read_content` globales; sus facultades individuales (asignar puestos, confirmar, editar funciones, control del vivo) valen en toda la organización | Publicar; asignar o controlar el vivo sin la facultad. «Asignar puestos» no maneja nóminas ni el directorio (decisión del 10/12/2026; en el código cuando se fusione `fix/permisos-etapa3-asignar-puestos`) |

## 3. Quién invita a qué (etapa 3)

```mermaid
flowchart LR
  A["Administración"] -->|"correo o enlace"| X1["cualquier acceso, incluida Administración<br/>(entra directo con Google, correo verificado)"]
  P["Responsable de Programa"] --> X2["Integrante, Integrante de Programa, Pastor;<br/>Responsable solo en equipos con program_managed<br/>(nunca base ni Programa)"]
  R["Responsable de equipo"] --> X3["solo Integrantes de su equipo"]
  L["Enlace de un solo uso"] --> X4["solo Integrante de un equipo (Programa incluido);<br/>abrirlo no lo consume, se canjea al iniciar sesión;<br/>vence a los 30 días"]
```

Programa invita Responsables solo donde puede nombrarlos (`set_team_responsible`, equipos con `teams.program_managed`). **El código aún no coincide:** `private.user_may_invite` deja invitar Responsables en cualquier equipo activo que no sea Programa (pendiente en `PENDIENTES.md`).

La regla se evalúa al crear, al gestionar y otra vez al canjear (si quien invitó perdió el permiso, no canjea). A quien ya tiene cuenta el acceso se le suma, nunca se le quita ni reemplaza.

## 4. Quién ve qué en cada superficie

| Superficie | Administración | Resp. Programa | Resp. equipo | Integrante | Pastor | Público |
| --- | --- | --- | --- | --- | --- | --- |
| Reunión publicada | sí | sí | sí | sí | sí | agenda y duración |
| Borrador | sí | sí | lectura (sin editar ni publicar) | solo el de reuniones de su equipo (ensayos); de las generales, solo lo publicado | no | no |
| Ensayo de equipo | sí | no | su equipo y equipos con invitación aceptada | solo si está asignado o es del equipo dueño | no | nunca |
| Programa paralelo (hija) | sí | sí | quien la planifica o participa | quien participa; el resto ve «Otra actividad en curso» | según participación | no aparece |
| Nombre del predicador oculto | sí | sí (y es quien lo oculta, junto con Administración) | no (decisión 10/12/2026; antes lo veía el Responsable de Multimedia) | «Predicador» | sí | no |
| Notas entre equipos (quien sale de un equipo no recupera al volver las notas anteriores) | notas generales sí; las que mencionan a alguien, no | si su equipo es destinatario | si su equipo es destinatario | si su equipo es destinatario; si la nota va ligada a una reunión, solo quien está confirmado en ella | no | no |

## 5. Vivo: relevo, cesión e interrupción (etapas 10 y 15)

```mermaid
sequenceDiagram
  participant C as Quien controla
  participant S as Servidor
  participant O as Otra persona autorizada
  C->>S: señal de vida cada pocos segundos
  Note over S: 30 s sin señal
  S-->>O: «Ana perdió la conexión hace 40 s» + «Tomar el control»
  O->>S: Tomar el control (take_live_control)
  S-->>C: «María tiene el control»
  Note over S,O: gana la primera persona; las demás ven quién lo tomó
  C->>S: puede volver a tomarlo si su acceso lo permite
```

Con 30 a 59 s sin señal, si hay suplente se le ofrece el control y solo él puede tomarlo con un toque («Tomar el control» con aviso); a los 60 s se abre a todas las personas habilitadas. Sin suplente no hay ventana: toma la primera persona habilitada. No hay traspaso automático ni cadena de suplentes. La ventana del suplente es de UX, no un límite de seguridad: `take_live_control` directo no la aplica (DECISIONS 13/11/2026). Si nadie toma el control: «El vivo está sin controlador»; Administración siempre puede cerrar la reunión.

**Quién puede tomar, recibir o iniciar y cerrar (E15):**

| Quién | Inicia y cierra | Toma el control | Recibe una cesión | Cede, interrumpe y envía cambios |
| --- | --- | --- | --- | --- |
| Administración, Responsable de Programa | Sí | Sí, también con el control en uso | Sí | Sí |
| Integrante de Programa con la facultad de vivo | Sí, solo si está confirmado en esa reunión | Control libre o perdido (en la ventana del suplente, solo si es el suplente), confirmado | Sí, confirmado | No |
| Responsable de otro equipo con la facultad | No | No directamente | Sí, confirmado en esa reunión | No |

**Sobre la fila «Responsable de otro equipo con la facultad»:** la facultad de vivo (`operate_live`) solo se puede dar dentro del equipo Programa; `set_member_faculty` la rechaza en cualquier otro equipo («Invalid faculty»). Música y Multimedia nunca la reciben por su propio equipo: esa fila solo vale para quien, además de ser Responsable de su equipo, es Integrante de Programa con la facultad.

Un Responsable de otro equipo nunca inicia ni cierra, aunque tenga la facultad (`private.can_start_close_live`: solo Administración, Responsable de Programa o Integrante de Programa con la facultad). Interrumpir, reanudar la jornada, enviar cambios del editor y fijar el suplente quedan para Administración y el Responsable de Programa (`private.can_lead_live`).

**Cesión:** quien controla (o Administración) ofrece el control a una persona de la lista; la oferta vale 2 minutos y solo mientras siga el mismo control. Hasta que la persona acepta con un toque, el control no cambia. Si no acepta, la rechaza o vence, sigue quien cedió. Cualquier persona habilitada puede tomar el control igual y eso anula la oferta.

**Se pierde el control** si se quita la facultad de vivo (aviso único) o si quien debe estar confirmado deja de estarlo en esa reunión; en ambos casos el control queda libre.

## 6. Lo que sigue igual

Público (`anon`): solo `public_agenda` y `public_now`; los ensayos nunca aparecen. Cobertura y confirmaciones: sin cambios.

Una nota que menciona personas la leen solo quien la escribió y las personas mencionadas: ni Administración la abre (`team_notes`, etapa 8). Una nota general la lee cada integrante de los equipos destinatarios y Administración.
