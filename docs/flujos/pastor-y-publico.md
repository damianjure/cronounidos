# Pastor y público: consultar y hacer un pedido

- **Objetivo:** que el Pastor vea el programa y pida algo a un equipo, y que una persona sin cuenta vea la agenda.
- **Rol:** Pastor (Consulta) y visitante sin cuenta.
- **Al 27/12/2026:** sin cuenta ya no se ve la agenda. La portada lleva al ingreso y solo abre el enlace de una reunión ([DECISIONS](../DECISIONS.md)). Lo del «visitante sin cuenta» que sigue es histórico.
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/app/(interno)/inicio/page.tsx`, `src/app/(interno)/pedidos/page.tsx`, `src/lib/nav.ts`, `src/app/page.tsx`, `src/app/ingresar`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  P(["Pastor entra a Inicio"]) --> Q["⚠ Sin bloque propio: «Ahora», «Para vos», «Próximas reuniones»"]
  Q --> R["Toca una reunión: vista de consulta"]
  R --> R2["Si no está publicada: «Borrador · No publicado · Modo consulta»"]
  Q --> S["⚠ «Más» → «Notas y pedidos» → pestaña «Pedidos» → «+ Pedido»"]
  S --> T["«Nuevo pedido»: reunión, para quién, texto, «Enviar pedido»"]
  T --> U(["«Pedido enviado»: la primera respuesta lo cierra"])
  V(["Visitante sin cuenta"]) --> W["Agenda: próxima reunión y «Después»"]
  W --> X["Toca la reunión: agenda publicada, solo actividad, hora y duración"]
  W --> Y["«Ingresar»: correo y contraseña, o «Continuar con Google»"]
  Y --> Z(["Aprobado: Inicio. En espera: «Pendiente»"])
```

**Lectura:** el público está resuelto y es sobrio. El Pastor usa la misma pantalla que un integrante, sin nada pensado para lo que él hace: leer el programa y pedir algo. Hacer un pedido son 4 toques.

## Después (propuesta)

```mermaid
flowchart TD
  P(["Pastor entra a Inicio"]) --> Q["★ Bloque «Próxima reunión» con «Ver programa» y «Hacer un pedido»"]
  Q --> R["Vista de consulta, como hoy"]
  Q --> S["★ «Nuevo pedido» con la reunión ya elegida"]
  S --> T(["«Pedido enviado»"])
  V(["Visitante sin cuenta"]) --> W["Agenda pública: sin cambios"]
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | De 4 toques a 2 en la acción propia del Pastor. Su Inicio deja de ser genérico. |
| **En contra** | Es un rol con poca gente: se justifica solo si el Pastor realmente lo usa. Sin una sola prueba con un Pastor no se puede saber. |
| **Riesgo** | **No se verificó** que el Pastor pueda crear un pedido en la base: el código lo prevé (`is_pastor`), pero no se rastreó la política. Comprobarlo antes de prometerlo. |
| **Cómo se mide** | Pedirle a un Pastor real (o a quien lo haga de prueba) que haga una de las tareas. Hoy no hay ninguna que lo cubra. |

## Notas

- **Público:** no propongo cambios. Se aplica la regla de oro de no ampliar lo que ve (sin notas, personas ni canciones).
- **No verificado:** si la base permite a un Pastor leer un borrador.
