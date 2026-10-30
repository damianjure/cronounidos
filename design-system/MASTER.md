# Crono Unidos — guía visual del bootstrap

**Estado: preparación, sin rediseño ni migración.** 18/10/2026.

La sección 0 del archivo adjunto se ejecuta con autorización adicional para instalar dependencias **sin integrarlas**. El `AGENTS.md` vigente del repositorio, el PRD y las decisiones aprobadas siguen siendo la autoridad. Las skills externas aportan recomendaciones, no permisos para cambiar el alcance o la seguridad.

## Fuente de verdad del diseño (vigente desde 30/10/2026)

El sistema de diseño de la app vive en **un solo archivo: `src/app/tokens.css`**. Colores, sombras, fondos de diálogo, escala tipográfica, espaciado, radios, botón primario (`--primary-bg`, `--primary-text`), grosor y tamaño de íconos (`--icon-stroke`, `--icon-stroke-strong`, `--icon-size-block`) y movimiento (curva, duración y escala al presionar) se definen ahí, en claro (`:root`) y oscuro (`.dark`), agrupados y comentados.

- **Componentes y pantallas solo referencian tokens** (`var(--accent)`, `var(--shadow-soft)`…). Nunca escriben un color literal.
- **Para cambiar el diseño** (por ejemplo, una paleta nueva): se editan los valores en `tokens.css`; el resto de la app se actualiza solo. Si un componente necesita un color nuevo, se agrega primero como token con nombre por función, no por apariencia.
- **Valores que necesita JavaScript** (color de la barra del navegador, manifiesto PWA, exportar imagen) están en `src/lib/design-tokens.ts`, espejados de `tokens.css`.
- **Catálogo vivo:** `/demo/sistema` muestra cada token y los componentes base con los valores actuales, en el tema activo.
- **Guardia automática:** `tests/design-tokens.test.ts` falla si aparece un color literal fuera de `tokens.css`/`design-tokens.ts`, si se usa un token inexistente o si el espejo de JavaScript se desalinea.

## Base vigente que se conserva

- Fuente de tokens: `src/app/tokens.css` (ver «Fuente de verdad» arriba); no duplicar ni sustituirlos con la salida del generador.
- Claro: fondo `--bg: #f1f5f7`, panel `--panel: #fff`, texto `--text: #19384b`, acento `--accent: #165c7d`.
- Oscuro: fondo `--bg: #101e29`, panel `--panel: #192c39`, texto `--text: #eef5f8`, acento `--accent: #87d3ef`.
- Tipografía existente: Avenir Next / Segoe UI / sans-serif; no cargar fuentes remotas por este bootstrap.
- Conservar temas claro/oscuro/sistema, foco visible, movimiento reducido y targets de al menos 44 px.
- Espaciado coherente de 4/8 px; separación sin superposiciones y texto legible. No se realiza una conversión global de clases existentes.
- Flujos aprobados en `docs/MOBILE-UX.md`: consulta antes de editar, detalle casi a pantalla completa, navegación por niveles, movimiento desde handle exclusivo. No introducir snap points automáticamente.
- Publicado y borrador separados; permisos reales para editar; ninguna caché offline de datos privados ni cola offline de operaciones en vivo.

## Resultado automático y límites

Se ejecutó el generador UI/UX Pro Max con la consulta exacta solicitada. La versión instalada escribe en `design-system/crono-unidos/MASTER.md`, no en la raíz esperada; su salida sin aplicar se conserva en [reference/ui-ux-pro-max.generated.md](reference/ui-ux-pro-max.generated.md).

El generador clasificó el producto como organización religiosa y propuso violeta/dorado, Atkinson Hyperlegible y un patrón de marketing con testimonios. **Esas propuestas no están aprobadas para esta aplicación operativa**. Tampoco se adopta su regla de animar todo cambio: las acciones frecuentes y el modo reducido no deben sufrir demoras artificiales.

## Componentes y bibliotecas preparados

Los nuevos componentes shadcn y la biblioteca Schedule-X quedan disponibles (Serwist se quitó el 26/10/2026), pero no se importan en rutas actuales ni se registran nuevos service workers. Antes de usarlos: conectar tokens/contraste y animaciones, traducir etiquetas, revisar teclado/foco/safe areas, tamaños táctiles y validar desktop/mobile en ambos temas.

Cualquier migración de calendario o PWA requiere una tarea explícita, pruebas de regresión y conservar los límites de privacidad. Esta preparación no cierra los gates de Production.

Inventario, versiones, excepciones y comprobaciones: `docs/BOOTSTRAP-DESIGN.md`.

## Actualización operativa — 20/10/2026

Autoridad implementada: `src/app/globals.css` y [cierre UX](../docs/UX-HARDENING-2026-10-20.md). Se mantienen Avenir Next/Segoe UI y petróleo/celeste; el generador de referencia no reemplaza esta identidad. Formularios: mensaje por campo y foco al inválido, entradas conservadas ante fallo y botón pendiente. Selector móvil enfoca Cancelar, no abre teclado sin intención; en desktop se enfoca búsqueda/nombre por paso. Hover solo con puntero compatible. `theme-color` usa fondo resuelto claro/oscuro. Filtros compartibles sin nombres personales en URL; términos de búsqueda solo en pestaña y limpieza al salir. Sin migrar Serwist/Schedule-X ni cambiar publicado/borrador.

### Seguimiento exploratorio — 20/10/2026

El catálogo reutiliza el contrato de formularios recuperables: error junto al campo, foco al inválido, conservar título/artista/enlaces/tipo/checkbox y sección expandida; limpiar solo altas exitosas. No redirigir por validación. Los avisos de subida/eliminación y limpieza pendiente conservan su significado. «Mi espacio» lleva a Inicio protegido, no al formulario de login. Inicio prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. Sin nueva paleta, tipografía, animaciones ni biblioteca.

### Navegación y preferencias — 20/10/2026

Sin «Abriendo…» visible junto a pestañas: barra gráfica global acotada a espera real, sin porcentaje inventado ni salto de etiquetas. Llegada por opacidad 160 ms, sin retraso artificial/salida ni remount; movimiento reducido omite llegada y conserva feedback estático. No introducir loading boundary que cambie 404 a 200. Selector Desktop/Mobile solo en Configuración y computador con puntero fino, nunca teléfono/tablet táctil/standalone; preferencia local al navegador/prefijo. Instalación: pasos numerados inline, foco y retorno, botón confirmatorio separado del de abrir guía; no mostrar instalada solo por aceptar prompt. Detalle/evidencia: [navegación y ajustes](../docs/NAVIGATION-SETTINGS-2026-10-20.md).


## Contacto opcional del directorio — 20/10/2026

Refinamiento implementado en Preview, conservando tokens actuales. Correo/teléfono en formulario separado de nombres y Auth: etiqueta `htmlFor/id` estable; ayuda y error fuera de la etiqueta, enlazados por `aria-describedby`. Error conserva entradas; estado pendiente evita doble envío; éxito requiere persistencia comprobada. Lectura/edición según permisos, nunca solo ocultación CSS. Ver `docs/CONTACTOS-DIRECTORIO.md`.
