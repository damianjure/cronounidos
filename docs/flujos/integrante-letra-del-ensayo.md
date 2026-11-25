# Integrante (música): abrir la letra antes del ensayo

- **Objetivo:** que un músico llegue a la letra y al repertorio de la próxima reunión sin buscar.
- **Rol:** Integrante del equipo de música (o cualquiera con acceso al repertorio).
- **Estado:** «Antes» = implementado (leído en el código el 24/11/2026). «Después» = **propuesta, no aprobada**.
- **Fuente:** `src/lib/nav.ts`, `src/app/(interno)/repertorio/page.tsx`, `src/app/(interno)/repertorio/[id]/page.tsx`, `src/app/(interno)/inicio/page.tsx`

Leyenda: ⚠ fricción detectada · ★ cambio propuesto.

## Antes

```mermaid
flowchart TD
  A(["Músico en Inicio"]) --> B["⚠ Inicio no tiene ningún enlace a canciones ni a letras"]
  B --> C["Barra de abajo: «Más»"]
  C --> D["«Música por reunión»"]
  D --> E["Lista de reuniones: enlace «Repertorio»"]
  E --> F["Repertorio de la reunión"]
  F --> G{"¿Qué vista tiene?"}
  G -->|"compartida"| H(["Ve cada canción con su letra"])
  G -->|"de música"| I["⚠ Despliega «Letra» canción por canción"]
  I --> H
```

**Lectura:** 4 toques (Más, Música por reunión, Repertorio, Letra), por un camino que el menú nombra distinto de como lo piensa el músico. Existe el aviso «Ver repertorio» cuando alguien comparte el repertorio, pero no depende del músico.

## Después (propuesta)

```mermaid
flowchart TD
  A(["Músico en Inicio"]) --> B["★ Tarjeta «Ahora» o «Tus próximas fechas» con «Ver repertorio»"]
  B --> C(["Repertorio con la letra de la primera canción abierta"])
  A --> D["Aviso «repertorio compartido»: ya trae «Ver repertorio»"]
  D --> C
```

## Pros y contras

| | |
| --- | --- |
| **A favor** | De 4 toques a 1 o 2, en lo que más usa un músico antes de ensayar. No cambia permisos ni datos. |
| **En contra** | Inicio ya es la pantalla más cargada (1281 líneas): hay que **sacar** algo para agregar esto, no apilar. |
| **Riesgo** | Bajo: solo un enlace a una pantalla existente. Mostrar el enlace solo si la persona tiene acceso al repertorio, para no caer en el 404 genérico. |
| **Cómo se mide** | Prueba de 5 tareas, tarea C: ¿cuántos toques y por qué camino? |

## Notas

- **No verificado:** si `/cronograma/{id}/ver` muestra letras (por lo leído, no).
- Texto de error vigente si no hay acceso: «No tenés acceso al repertorio de esta reunión.»
