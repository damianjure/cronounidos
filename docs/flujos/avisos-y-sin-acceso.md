# Todos los roles: dos «Avisos» y qué pasa sin permiso

- **Objetivo:** que nadie confunda dos pantallas con el mismo nombre ni se quede perdido ante un permiso que falta.
- **Rol:** todos los que inician sesión.
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta**; el cambio de nombre ya fue decidido en [DECISIONS.md](../DECISIONS.md) («Nombres de la barra de abajo y de Avisos», 20/11) y falta construirlo.
- **Fuente:** `src/components/respuestas/respuestas-header.tsx:18`, `src/components/notice-inbox.tsx:283`, `src/app/(interno)/confirmaciones/page.tsx`, `src/app/not-found.tsx`, `src/components/access-denied.tsx`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## A. Dos pantallas «Avisos»

### Antes

```mermaid
flowchart TD
  A(["Persona busca «Avisos»"]) --> B{"¿Cuál toca?"}
  B -->|"menú o barra «Avisos»"| C["Pantalla con pestañas Confirmar, Disponibilidad y Feedback, título «Avisos»"]
  B -->|"campana o «Más → Notificaciones»"| D["Bandeja de avisos: título de página «Notificaciones», encabezado «Avisos»"]
  C --> E["⚠ Mismo nombre, contenido distinto"]
  D --> E
  D -->|"enlaces «Cambiar en Confirmaciones», «Ver respuestas»"| F["⚠ Pantalla vieja «Confirmaciones», fuera del menú"]
  F -->|"si no gestiona a otros"| C
```

### Después (propuesta)

```mermaid
flowchart TD
  A(["Persona busca"]) --> B["Menú «Avisos»: Confirmar, Disponibilidad, Feedback"]
  A --> C["★ Campana «Notificaciones»: el encabezado también dice «Notificaciones»"]
  C -->|"★ los enlaces van directo a «Avisos»"| B
  F["★ «Confirmaciones» solo para quien gestiona a otros, con otro nombre"] -.-> B
```

## B. Sin permiso

### Antes

```mermaid
flowchart TD
  A(["Persona abre una ruta sin permiso"]) --> B{"¿Qué ruta?"}
  B -->|"nueva reunión, puestos, compartir, disponibilidad de equipo, en vivo"| C["notFound(): «No encontramos esta página» o «…esta reunión»"]
  B -->|"acción en vivo denegada después de cargar"| D["«No tenés acceso a esto» + «Volver a Inicio»"]
  C --> E["⚠ No distingue «no existe» de «no tenés permiso»"]
```

### Después (propuesta)

```mermaid
flowchart TD
  X(["Persona sigue un enlace del menú o de un aviso, sin permiso"]) --> Y["★ «No tenés acceso a esto» y a quién pedirlo"]
  Z(["Persona escribe una ruta que nadie le enlazó"]) --> W["Sigue el 404: no revela que existe"]
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Cumple una decisión que ya tomaste (nombre «Notificaciones»). Evita que alguien con acceso parcial crea que la app está rota. |
| **En contra** | El 404 uniforme es una decisión de seguridad consciente (no revelar rutas). Mostrar «no tenés acceso» solo en rutas enlazadas desde el menú o un aviso conserva el beneficio, pero exige decidir cuáles. |
| **Riesgo** | **Medio:** toca permisos. Cualquier cambio de respuesta a «sin permiso» va con `rls-reviewer` y pruebas de que anon y roles sin permiso siguen recibiendo lo mismo. |
| **Cómo se mide** | Prueba de 5 tareas, tarea B: ¿por qué lado entra a «Avisos»? |

## Notas

- «Completar puestos» y otras entradas también deberían revisarse con este criterio.
- AccessDenied hoy solo se usa dentro de la consola en vivo.
