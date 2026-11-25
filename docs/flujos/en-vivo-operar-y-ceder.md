# En vivo: operar la reunión y pasar el control

- **Objetivo:** llevar la reunión en tiempo real y que el control pase a otra persona sin cortes.
- **Rol:** quien opera el vivo (Responsable de Programa, Admin o quien reciba el control); el resto solo mira.
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta menor, no aprobada**.
- **Fuente:** `src/components/live/live-console.tsx`, `src/components/live/live-actions-menu.tsx`, `src/lib/live/relay.ts`, `src/lib/nav.ts:151`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Día de reunión"]) --> B["«En vivo» en la barra, o «Abrir en vivo» en Inicio"]
  B --> C{"¿Puede operar?"}
  C -->|"no"| D(["Marca «Solo ver»: sin botones de control"])
  C -->|"sí"| E["«Iniciar reunión» → «Confirmar inicio»"]
  E --> F["Botón principal «Siguiente: actividad»"]
  F --> G{"¿Pasa el control?"}
  G -->|"sí"| H["⚠ «Más acciones» → «Ceder el control» → elegir persona"]
  H --> I["Receptor: «Aceptar el control» o «Ahora no»"]
  G -->|"no"| J["«Cerrar reunión»: casilla + «Cerrar reunión definitivamente»"]
  F --> K{"¿Se corta la señal del que controla?"}
  K -->|"30 s sin latido"| L["Los demás ven «perdió la conexión» y «Tomar el control»"]
  L --> M["Hasta 60 s solo el suplente puede aceptar"]
```

**Lectura:** es el flujo más maduro: pide confirmación en lo irreversible, avisa cuando se pierde la señal y define quién puede tomar el control. No hay evidencia de uso real de este flujo; los problemas conocidos están en [PENDIENTES.md](../PENDIENTES.md) (control que se pierde tras 30 s de silencio, y responsables de otros equipos que reciben el control pero no pueden tomarlo directo).

## Después (propuesta menor)

```mermaid
flowchart TD
  A(["Día de reunión"]) --> B["«En vivo» en la barra"]
  B --> C{"¿Puede operar?"}
  C -->|"no"| D["★ «Solo ver» muestra quién tiene el control y cómo pedirlo"]
  C -->|"sí"| E["Botón principal «Siguiente»"]
  E --> F["★ «Ceder el control» visible junto al botón principal, no dentro de «Más acciones»"]
  F --> G(["Receptor acepta o rechaza"])
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Pasar el control es la acción más urgente si el operador tiene un problema, y hoy está dos toques adentro. Quien solo mira sabe a quién acudir. |
| **En contra** | Un botón más junto al principal aumenta el riesgo de toque equivocado en plena reunión. |
| **Riesgo** | Medio: toca el control del vivo. Va con test y revisión antes de cambiar. |
| **Recomendación** | **Es el flujo que menos tocaría.** Probarlo con dos personas reales antes de cambiar nada. |

## Notas

- **No verificado:** cuánto dura exactamente la oferta de control (la pantalla muestra «Vence en N s»).
- Fuera de los días de reunión, nadie salvo Admin y Programa Responsable tiene ruta a «Próxima». Es una decisión de visibilidad, no un defecto probado.
