# Integrante: contestar disponibilidad y marcar días

- **Objetivo:** que el responsable sepa cuándo puede servir una persona, con el menor esfuerzo para ella.
- **Rol:** Integrante de un equipo.
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/components/respuestas/availability-view.tsx`, `src/app/(interno)/disponibilidad/actions.ts`, `src/app/(interno)/inicio/page.tsx` · [DECISIONS.md](../DECISIONS.md) §«Disponibilidad: consultar por función y «Días que puedo»»

**Actualización (21/12/2026):** los días se cargan en Mi servicio › Disponibilidad, en una sola lista: un toque «puedo», dos «no puedo», y un botón para todo (lo propuesto en «Después»). El diagrama «Antes» queda como registro.

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Llega la consulta"]) --> B{"¿Por dónde entra?"}
  B -->|"fila «Responder» en Inicio"| D
  B -->|"menú «Avisos»"| C["⚠ Abre la primera pestaña con pendientes, que puede no ser esta"]
  C --> D["Pestaña «Disponibilidad»"]
  D --> E["«¿Podés servir en estas fechas?»: «Disponible» o «No disponible»"]
  E --> F(["Guardada: pasa a «Ya enviadas»"])
  D --> G["⚠ Sección «Días que puedo servir»: tildar domingos + «Marcar los días que puedo»"]
  D --> H["⚠ Sección «Marcar días»: calendario + «Guardar N días»"]
  D --> I["⚠ «Bloquear un rango de fechas»: Desde, Hasta, «Guardar días»"]
  G --> J(["Días ofrecidos: el responsable los ve en «Se ofrecieron»"])
  H --> K(["Ausencias cargadas: ganan sobre lo ofrecido"])
  I --> K
```

**Lectura:** responder a una consulta son 3 toques desde el menú. Para decir «sí puedo estos días» y «no puedo estos otros» hay **tres mecanismos distintos** en la misma pantalla.

## Después (propuesta)

```mermaid
flowchart TD
  A(["Llega la consulta"]) --> B["★ Fila en Inicio con la fecha y los botones «Disponible» y «No disponible» ahí mismo"]
  B --> C(["Respondida en 1 toque"])
  A --> D["Menú «Avisos», pestaña «Disponibilidad»"]
  D --> E["★ Un solo calendario: cada toque en un día alterna sin informar, puedo, no puedo"]
  E --> F["★ Un único «Guardar»"]
  F --> G(["El responsable ve «Se ofrecieron» y las ausencias"])
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Responder baja de 3 toques a 1. Un solo modelo mental para los días: tres estados en un calendario. |
| **En contra** | Cambia una pantalla ya construida (PR #262 es de hoy). El calendario de tres estados necesita buena leyenda para no confundir en celular. |
| **Riesgo** | «Sin informar» nunca debe leerse como «no puede» (regla vigente). Tocar el modelo de datos exige migración aditiva y revisión de RLS (`rls-reviewer`). |
| **Cómo se mide** | Prueba de 5 tareas, tarea B: ¿por dónde entra y cuánto tarda? |

## Notas

- El rango «Bloquear un rango de fechas» sirve para vacaciones. En el calendario unificado podría quedar como atajo, no como sección aparte.
- **Sin verificar en pantalla:** si la fila de Inicio admite los botones en línea sin romper el límite de tamaño de esa pantalla (1281 líneas).
