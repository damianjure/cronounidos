# Integrante: responder una asignación y proponer reemplazo

- **Objetivo:** confirmar una asignación, o avisar que no se puede y, si se quiere, proponer a otra persona.
- **Rol:** Integrante de un equipo (o Responsable actuando como integrante).
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026, no visto en pantalla). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/app/(interno)/inicio/page.tsx`, `src/components/confirmations/decline-form.tsx`, `src/components/notice-inbox.tsx`, `src/app/(interno)/avisos/actions.ts`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Integrante abre Inicio"]) --> B["Bloque «Ahora»: «Te toca» + puesto"]
  B --> C{"¿Se pueden leer sus filas?"}
  C -->|"sí"| D["Botón «Confirmar» en la tarjeta"]
  C -->|"no"| E["⚠ «Ver y confirmar» o «Ver y avisar que no puedo»: salta a Avisos → Confirmar"]
  D --> F(["Confirmado: vuelve a Inicio"])
  E --> G["Tarjeta con «Confirmar», «Aún no lo sé» y «No puedo»"]
  G --> F
  G -->|"toca «No puedo»"| H["Se despliega «Motivo (opcional)»"]
  H -->|"«Confirmar que no puedo»"| I[["Avisa a quien planifica o asigna"]]
  I --> J(["Queda en «No puedo» sin reemplazo propuesto"])
  J -.->|"para proponer a alguien: campana → aviso"| K["⚠ «Proponer reemplazo» existe solo dentro de un aviso"]
  K --> L["Elige persona del equipo + motivo → «Enviar pedido de cambio»"]
  L --> M(["«Pedido enviado»: Programa aprueba o rechaza"])
```

**Lectura:** confirmar es 1 toque cuando todo carga. Avisar que no se puede son 2 o 3. Proponer reemplazo son unos 4 más y exige acordarse de ir a la campana.

## Después (propuesta)

```mermaid
flowchart TD
  A(["Integrante abre Inicio"]) --> B["★ Tarjeta «Ahora» con «Confirmar» y «No puedo» siempre a la vista"]
  B -->|"«Confirmar»"| C(["Confirmado en 1 toque"])
  B -->|"«No puedo»"| D["Hoja corta con «Motivo (opcional)»"]
  D --> E{"★ ¿Querés proponer a alguien? (opcional)"}
  E -->|"no"| F[["Avisa a quien planifica"]]
  E -->|"elige a una persona del equipo"| G[["Avisa y crea el pedido de cambio"]]
  F --> H(["Queda en «No puedo»"])
  G --> I(["Programa aprueba o rechaza y se avisa"])
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Quien dice «no puedo» ya está pensando en quién lo reemplaza: se resuelve en el mismo momento. Quita el desvío por la campana. |
| **En contra** | La hoja de «No puedo» gana un paso opcional. Solo aparece si el equipo tiene candidatos; si no, queda como hoy. |
| **Riesgo** | El pedido de cambio ya tiene reglas (uno por vez, asignación vigente). Reusar `request_swap`, no duplicar la lógica. |
| **Cómo se mide** | Prueba de 5 tareas, tarea A: ¿propone a alguien sin ayuda? |

## Notas

- **No verificado:** si la tarjeta de «Ahora» en Inicio ofrece «No puedo» en la misma tarjeta o solo en Avisos → Confirmar.
- La nota de motivo ya es opcional (resuelve el hallazgo M2 de la pasada del 14/11).
