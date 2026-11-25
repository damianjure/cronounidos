# Responsable de área: completar puestos y consultar disponibilidad

- **Objetivo:** que un puesto vacío termine con una persona asignada que de verdad puede.
- **Rol:** Responsable de un equipo (también Programa y Admin).
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/app/(interno)/inicio/page.tsx:860`, `src/app/(interno)/cronograma/[id]/puestos/page.tsx`, `src/components/editor/position-actions.tsx`, `src/app/(interno)/disponibilidad/equipo/page.tsx`, `src/app/(interno)/mi-area/page.tsx`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Responsable en Inicio"]) --> B["⚠ «Completar puestos» lleva a Equipo, no a Puestos"]
  B --> C["Equipo: tareas, «Propuestas de Programa», indicaciones por bloque"]
  A --> D["Crono → reunión → «Personas» → «+ Asignar persona»"]
  A --> E["Avisos → Disponibilidad → «Consultar disponibilidad de mi equipo»"]
  E --> F["«Consultar fechas»: domingos y función por persona"]
  F --> G["Resultado: Disponibles, Sin responder, No disponibles"]
  G -->|"«Asignar»"| H["Puestos"]
  D --> H
  H --> I["Puesto «Sin asignar» con marca «Vacante» → «Asignar»"]
  I --> J["Hoja: persona, motivo si estaba no disponible, nota, casilla «Confirmo la asignación en pendiente»"]
  J --> K(["«Guardar asignación»: «Cambios guardados»"])
  C -.->|"responde una propuesta de Programa"| L["«Aceptar» o «Rechazar»"]
```

**Lectura:** el flujo de fondo funciona y es bueno: la lista de personas ya se ordena por disponibilidad y la consulta por función es nueva. El defecto es de **entrada**: el atajo más visible, «Completar puestos», no lleva donde se completan los puestos.

## Después (propuesta)

```mermaid
flowchart TD
  A(["Responsable en Inicio"]) --> B["★ «Completar puestos» abre Puestos con las vacantes primero"]
  B --> C["Puesto vacante → «Asignar»"]
  C --> D["Hoja con personas ordenadas por disponibilidad, como hoy"]
  D --> E(["Asignada"])
  A --> F["★ Aviso de respuesta a la consulta: «Asignar» abre la hoja ya con la persona elegida"]
  F --> E
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Arreglo chico de enlace, de 2 desvíos a 0. La respuesta a la consulta termina en la asignación sin pasos intermedios. |
| **En contra** | «Completar puestos» hoy sirve también para ver el resumen del equipo en Equipo. Hay que decidir si conviven dos botones. |
| **Riesgo** | Bajo si solo cambia el destino de un enlace. Mantener los mismos permisos de `/puestos`. |
| **Cómo se mide** | Prueba de 5 tareas, tarea E: ¿llega a Puestos en el primer intento? |

## Notas

- La casilla obligatoria «Confirmo la asignación en pendiente…» parece un freno contra toques accidentales. No se propone quitarla sin ver cuánta gente se traba ahí.
- **No verificado:** cómo recibe el aviso la persona asignada (detalles no rastreados).
