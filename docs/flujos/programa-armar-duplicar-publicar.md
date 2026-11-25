# Programa: armar una reunión, duplicar, publicar y compartir

- **Objetivo:** dejar publicada la reunión de la semana y mandar el programa, con el menor trabajo repetido.
- **Rol:** Responsable de Programa o Admin.
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/app/(interno)/cronograma/page.tsx`, `src/components/editor/new-meeting-form.tsx`, `src/components/editor/meeting-editor.tsx:1326-1400`, `src/app/(interno)/cronograma/[id]/compartir/page.tsx`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Programa en Crono"]) --> B{"¿Cómo arma la reunión?"}
  B -->|"desde cero"| C["«+ Nueva reunión»: Tipo, Plantilla, Reunión habitual, Título, Fecha, Hora"]
  B -->|"copiar otra"| D["Abre esa reunión y entra al editor"]
  D --> E["⚠ «Duplicar reunión» está al pie del editor"]
  E --> F["Casillas de qué copiar: Estructura, Responsables, Canciones, Anuncios, Notas, Recursos"]
  F --> G["⚠ No pregunta fecha ni hora"]
  G --> H["«Duplicar como borrador»: título «… (copia)»"]
  H --> I["⚠ La copia sale con los datos del original y hay que corregir la fecha a mano"]
  C --> J["Editor del borrador"]
  I --> J
  J --> K["«Publicar»"]
  K --> L["«¿Publicar los cambios?»: a cuántos se avisa y qué queda pendiente"]
  L --> M(["Publicada"])
  M --> N["«Compartir» → «Compartir programa»: PDF público o de equipo"]
  N --> O["⚠ Si no está publicada: «Publicá el cronograma para poder generar el PDF»"]
```

**Lectura:** crear de cero tiene aviso de duplicado. Duplicar, que es lo que se repite cada semana, está escondido, no pide fecha y no avisa de choque. El diálogo de publicar, en cambio, está bien resuelto: informa sin bloquear.

## Después (propuesta)

```mermaid
flowchart TD
  A(["Programa en Crono"]) --> B["«+ Nueva reunión»"]
  B --> C{"★ ¿Cómo empezar?"}
  C -->|"★ «Copiar la anterior»"| D["★ Pide fecha y hora, sugiere el próximo domingo"]
  C -->|"desde cero o plantilla"| E["Formulario actual"]
  D --> F["★ Casillas de qué copiar + aviso: las confirmaciones vuelven a pendiente"]
  F --> G["Aviso de reunión duplicada o superpuesta, como hoy"]
  E --> G
  G --> H["Editor del borrador"]
  H --> I["«Publicar»: el diálogo actual de pendientes"]
  I --> J(["Publicada"])
  J --> K["★ Pantalla de cierre con «Compartir programa» a la vista"]
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | Duplicar pasa a ser el camino principal y pregunta lo único que cambia siempre: la fecha. Evita reuniones con fecha vieja. |
| **En contra** | Ya existe «Reunión habitual» al crear (bases y series): puede cubrir buena parte. Antes de construir, comprobar con la prueba si Programa usa eso o duplica. |
| **Riesgo** | Duplicar copia personas: pueden asignarse sin que la persona esté disponible esa fecha. El hallazgo M4 del 14/11 ya lo marcó. Reusar la RPC existente, sin reescribirla. |
| **Cómo se mide** | Prueba de 5 tareas, tarea D: ¿duplica o repite a mano? ¿corrige la fecha? |

## Notas

- **No verificado en la base de datos:** que la copia conserve la fecha del original. El cliente envía `snapshot.metadata` con solo el título cambiado (`meeting-editor.tsx:1370`), pero la RPC pudo redefinirse después.
- «Crear reunión desde una base» (T6 del 20/11) y «series por nombre» ya existen. Esta propuesta no los reemplaza.
