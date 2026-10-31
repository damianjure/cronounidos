# Referencias vigentes — Crono Unidos

**28/10/2026 · Documentación y diseño, sin implementación.**

- [Sistema de diseño](../../../DESIGN.md): documento único; esta paleta es la identidad vigente (30/10/2026), pendiente de pasar a `src/app/tokens.css`.
- [Paleta objetivo](paleta-objetivo.json): azul convencional del PDF, fondo unificado y dirección oscura.
- [Unificación Códex](../../UNIFICACION-CODEX.md): reglas y evolución A01–A65; los acuerdos posteriores prevalecen solo en el punto que cambian.
- [Continuidad](../../CONTINUIDAD-CODEX-2026-10-28.md): punto de partida para retomar.

## Imágenes conservadas

| Referencia | Alcance |
|---|---|
| [Escritorio claro](referencias/01-escritorio-claro.png) | Estructura, azul convencional y fondo unificado |
| [Escritorio oscuro](referencias/02-escritorio-oscuro.png) | Dirección oscura aprobada |
| [Tareas móvil](referencias/03-tareas-movil.png) | B ajustada; **solo composición**, coral reemplazado |
| [Inicio de Producción](referencias/04-inicio-produccion.png) | Jerarquía y fuente de Abrir reunión; coral reemplazado |
| [Configurar PDF](referencias/05-configurar-pdf.png) | Encabezado/Bloques/Pie, grupos plegables y preset; coral reemplazado |
| [Detalle de tarea](referencias/06-detalle-tarea.png) | Instrucción, personas y cierre de tarea; coral reemplazado |
| [Publicado/Borrador y ficha propuesta](referencias/07-publicado-borrador-ficha.png) | Cabecera compacta solicitada; ficha inferior aún propuesta, **sin transformar la consulta en vivo** |
| [Vivo móvil](referencias/08-vivo-movil-orden-elegido.png) | Ahora arriba y Sigue grande debajo con nota visible; coral reemplazado |

Las imágenes con coral prueban jerarquía, no la paleta vigente. Las cifras/personas son ejemplos; no aprueban permisos ni datos reales. Una imagen no confirma funcionamiento, accesibilidad, sincronización o tipografía exacta.

## PDFs fuente

- [Menú por rol actualizado](fuentes/menu-por-rol-actualizado.pdf), 40 páginas.
- [Domingo por área](fuentes/domingo-por-area.pdf), 19 páginas; ampliaciones posteriores son complementarias, no aprobadas automáticamente.

Son copias sin cambios; no se modificaron los originales en Descargas. [manifest.json](manifest.json) conserva SHA-256 y alcance de cada archivo. Los sidecars de las imágenes conservan la procedencia/prompt disponible. El vivo móvil conserva su origen visual; el historial completo de generación permanece en la conversación.

## Límites

Los enlaces `127.0.0.1` del panel Impeccable son temporales y no son entregables desplegados. Esta carpeta permite retomar sin depender del servidor del panel ni de los archivos de imágenes fuera del proyecto. No se creó `.impeccable/design.json`: debe extraerse del diseño implementado, no simular componentes activos desde maquetas.
