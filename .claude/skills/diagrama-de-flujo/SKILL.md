---
name: diagrama-de-flujo
description: Crear o actualizar diagramas de flujo de usuario de cronounidos en Mermaid, versionados en docs/flujos/. Usar al pedir un flujo, mapear un recorrido entre pantallas, decisiones y caminos de error, o documentar cómo una persona llega a un resultado (por ejemplo, consultar disponibilidad o confirmar una asignación).
---

# Diagrama de flujo de usuario (cronounidos)

Un diagrama por objetivo de la persona. Se guarda en `docs/flujos/<tema>.md` como bloque Mermaid, para que GitHub lo muestre y se revise en un PR.

## Antes de dibujar (obligatorio)

1. **Objetivo en una frase**: qué logra la persona al final del flujo.
2. **Quién**: el rol, tomado de [DECISIONS.md](../../../docs/DECISIONS.md) (Admin y Consulta globales; Responsable de área, Colabora y Solo ve por equipo). El PRD histórico no manda: ante conflicto prevalece DECISIONS.
3. **Fuente real**: leer la pantalla en `src/app/` y la acción o RPC que la respalda. No dibujar de memoria ni inventar ramas. Si algo no está documentado ni en el código, marcarlo como `supuesto` en el diagrama.
4. **Estado**: si el flujo está implementado, planeado o solo en wireframe. Va en el encabezado del archivo.

## Elementos y notación

| Elemento | Mermaid |
| --- | --- |
| Entrada | `([Entra desde Avisos])` |
| Pantalla | `[Disponibilidad]` |
| Acción de la persona | `(Toca «Disponible»)` |
| Decisión | `{¿Tiene función en el equipo?}` |
| Proceso del sistema | `[[RPC add_unavailability]]` |
| Fin | `(((Asignada al puesto)))` |

Cada flecha lleva etiqueta con el disparador: `-->|toca «Disponible»|`. Sin flechas mudas.

## Cómo construirlo

1. Camino feliz primero, de la entrada al fin.
2. Decisiones y ramas, con el criterio escrito en el rombo.
3. Caminos de error y recuperación: sin permiso, sin conexión, datos vencidos, acción repetida.
4. Procesos del sistema que ocurren por detrás: avisos, asignación automática, registros.
5. Puntos de salida: dónde puede abandonar la persona y qué queda guardado.

## Particularidades de esta app

- **Permisos**: en cada ramal que lee o escribe datos, anotar quién puede hacerlo (RLS o permiso por equipo). Es donde esta app tiene su riesgo; un flujo que no lo muestra está incompleto.
- **Estados que no se confunden**: «sin informar» no es «no puede»; borrador, publicado y en vivo son estados distintos; el puesto sin asignar es distinto de una asignación pendiente.
- **Dos formatos**: si el recorrido cambia entre celular y escritorio, un diagrama por formato o una nota explícita en la rama.
- **Textos de pantalla**: usar los rótulos reales de la interfaz entre «».

## Formato del archivo

````markdown
# <Nombre del flujo>

- **Objetivo:** …
- **Rol:** …
- **Estado:** implementado | planeado | wireframe
- **Fuente:** `ruta/del/código` · DECISIONS.md (sección)

```mermaid
flowchart TD
  …
```

## Notas
- Permisos, supuestos y pendientes.
````

## Reglas

- Máximo unas 15 a 20 cajas por diagrama; si crece, partirlo en subflujos enlazados.
- Agregar el archivo nuevo a `docs/flujos/README.md` (índice).
- Un flujo que cambia el comportamiento aprobado se registra también en DECISIONS.md; este skill no decide diseño.
- No tocar `DESIGN.md` ni los tokens desde acá: un diagrama documenta recorridos, no estilos.
