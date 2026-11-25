# Disponibilidad por función y «Días que puedo»

- **Objetivo:** que un responsable sepa quién puede servir en qué función, ya sea porque lo consultó o porque la persona se ofreció sola.
- **Rol:** Responsable de área (consulta) e integrante del equipo (responde u ofrece días).
- **Estado:** implementado (PR #262, fusionado en `main`; migraciones aplicadas a producción el 24/11/2026). Pendiente: revisarlo en el celular.
- **Fuente:** `src/app/(interno)/disponibilidad/actions.ts`, `src/components/respuestas/availability-view.tsx` · [DECISIONS.md](../DECISIONS.md) §«Disponibilidad: consultar por función y «Días que puedo»»

## A. El responsable consulta por función

```mermaid
flowchart TD
  A([Responsable abre la consulta de disponibilidad]) --> B[Formulario: una fila por persona]
  B --> C{¿Cambia la función?}
  C -->|no, queda la principal| D(Envía la consulta)
  C -->|sí, elige otra función que la persona tiene en el equipo| D
  D --> E[[Se guarda availability_requests.role_id]]
  E --> F[Persona ve en Avisos → Disponibilidad: «como función»]
  F --> G{¿Responde?}
  G -->|toca «Disponible»| H[[Se asigna al puesto de la función pedida]]
  H --> I(((Asignada)))
  G -->|no responde| J[Tablero: «Consultada como …»]
  J -->|vuelve a pedir con otra función| D
```

## B. La persona ofrece «Días que puedo»

```mermaid
flowchart TD
  A([Persona abre Disponibilidad]) --> B(Marca los días que sí puede)
  B --> C{¿El día tiene una ausencia cargada?}
  C -->|sí, la ausencia gana| D(((No aparece en «Se ofrecieron»)))
  C -->|no| E[[Se guarda el día ofrecido]]
  E --> F[Responsable ve el día en «Se ofrecieron» con su función principal]
  F --> G(((No se asigna a nadie: marcar un día no asigna)))
```

## Notas

- **Sin informar no es «no puede».** Un día sin marcar queda «sin informar»; nunca se interpreta como que la persona no puede.
- **Función por defecto.** Sin función guardada en la consulta rige la función principal de la persona.
- **Permisos.** Consultar a una persona pasa por `private.can_ask_availability` (migraciones `20261214090000` y `20261214100000`). Falta anotar acá qué ve cada rol; completarlo al revisar las políticas RLS.
- **Supuesto:** no se dibujó la rama de la persona que no puede. Las ausencias se cargan con `add_unavailability` (`actions.ts`), pero no se verificó cómo se enlaza con la respuesta a una consulta.
