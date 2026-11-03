# Navegación, visualización e instalación — 20/10/2026

## Pedido y contrato

El propietario no quería «Abriendo…» junto a cada pestaña; pidió navegación más fluida, selector de visualización dentro de Configuración (no header), y botón de instalación con pasos y confirmación. No pidió asistente OAuth ni selector de animaciones.

- Progreso real `useLinkStatus`, una línea gráfica global sin texto visible ni cambio de ancho de los enlaces. Estado «Cargando página» solo accesible; no tapa contenido ni bloquea interacción. Nunca simular porcentaje.
- Llegada del contenido por opacidad 160 ms, sin esperar ni animar la salida, sin remount de formularios ni afectar cambios de query o acciones en la misma página. Cancelación de animación anterior; movimiento reducido conserva barra estática y omite transición del contenido.
- No se agrega `loading.tsx`: se conserva la decisión de respuestas 404/guards sin streaming que cambie el status HTTP. No se cachean datos privados ni permisos para aparentar rapidez.
- Selector Desktop/Mobile solo en Configuración, computadora con mouse/puntero fino, no teléfono, tablet táctil ni standalone. Preferencia en este navegador y prefijo de la app; sobrevive navegación/recarga. En móvil real se usa layout móvil independientemente de esa preferencia.
- «Instalar app» expande guía, foco y Escape/cierre con retorno al botón; no instala por abrir. Captura global de `beforeinstallprompt`, pero `prompt()` solo desde «Continuar con instalación». Aceptar no equivale a instalación completada: esperar `appinstalled`/standalone. Cancelación/fallo sin falso éxito; guía manual iPhone/iPad, Android y computadora cuando el navegador no ofrece prompt. Sin ampliar scopes ni cachear nuevos datos; datos privados siguen requiriendo red.

## Rendimiento: evidencia y límites

Antes, Preview autenticada, una pasada secuencial de clic a encabezado visible mediante Brave/CUA: Cronograma **2130 ms**, Personas **1031 ms**, Calendario **996 ms**. Incluye overhead de automatización, latencia de red y estado frío/caliente no controlado; no es Core Web Vitals ni benchmark estadístico.

Identificado waterfall real: `getUser` → membresía → perfil. Los últimos dos son independientes y ahora se consultan en paralelo **después** de validar identidad. Se mantienen aprobación, organización, RLS y errores cerrados. No se elimina validación del proxy ni se agrega caché compartida. Test determinista con 40 ms por fase: antes inicio de consultas `[40,80]` y total 120 ms; después `[40,40]` y 80 ms. Demuestra un viaje de dependencia menos, **no promete 33% de mejora real**. No se fuerza prefetch completo de todos los equipos/roles en segundo plano.

## Verificación

- Auth focalizado: **43 aprobados**, incluye test rojo/verde de concurrencia y errores/aprobación previos.
- Primer check: **346 tests /36 suites**, lint/tipos/build aprobados.
- Base con nuevos casos y ajuste final visual: **74 aprobadas /10 no aplicables**. Prompt nativo simulado para accepted/dismissed/error, captura antes de Settings, no instalación automática y no éxito anticipado; guía/foco/Escape/axe, movimiento reducido y modo standalone simulado. Listas numeradas, llegada normal y movimiento reducido revalidados; capturas claro desktop/mobile revisadas.
- Revisión de código independiente: sin hallazgos accionables; cierre sujeto a E2E.
- Prueba física Android/iPhone de instalación sigue pendiente: emulación y eventos sintéticos no la sustituyen.

## Referencias oficiales

[Next useLinkStatus](https://nextjs.org/docs/app/api-reference/functions/use-link-status), [Next prefetch](https://nextjs.org/docs/app/guides/prefetching), [MDN beforeinstallprompt](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event), [MDN instalación](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt), [Apple app web iPhone](https://support.apple.com/en-lamr/guide/iphone/iphea86e5236/ios).


### Hallazgo y reparación adicional de PWA

Prefijo falló dos veces en la comprobación estricta de limpieza de logout: reaparecía `chrono-public-shell:crono:v3`. La traza filtrada mostró lecturas tardías del icono 192; `caches.open` para una lectura creaba de nuevo el contenedor borrado. Corregido a `caches.match(..., {cacheName:CACHE})`, sin consultar cachés ajenas ni escribir por leer. Cache miss usa red/503, instalación conserva su precache mínimo. Dos regresiones rojo/verde en root y `/crono`; **10 tests PWA y prefijo reconstruido 8/8 aprobados**, sin cambiar timeout ni expectativa de limpieza. Los fallos intermedios se conservan como evidencia, no se ocultan con un retry sin fix. Fuente de fix independiente `6c2c74f`; auth paralelo `5e1836c`.

### Límite de entrega

La unidad de UI/configuración conserva proveedor global de eventos, controles y regresiones juntos; supera el presupuesto orientativo de 400 líneas. Se separaron los fixes de acceso y caché en commits independientes revisables; no se comprimieron código, documentación ni tests para esconder el tamaño. Rollback de UI: componentes de display/install/arrival, integración Shell/Providers/Configuración/Más y sus estilos/tests; independiente de los fixes de Auth/SW y sin migraciones.


## Cierre local verificado

Después del fix SW: **348 tests /36 suites, lint/tipos/build** aprobados; **123 E2E aplicables (74 base +41 autenticadas +8 prefijo)**, 11 combinaciones no aplicables. Pasadas finales sin retries; hubo dos fallos intermedios del prefijo antes de corregir el código, no se declara historial sin fallos. Cobertura crítica configurada: **98,48% líneas /94,68% ramas**, no toda la UI. Revisión independiente de UI/Auth y delta SW aprobadas. Axe Settings/guía desktop/mobile sin violaciones, cuatro capturas locales revisadas en `qa/navigation-settings-2026-10-20/`. Datos ficticios y archivos de fixtures retirados por teardown; sin correos reales.

Logs finales locales: `/tmp/crono-navigation-delivery-check.log`, `-delivery-base.log`, `-delivery-auth.log`, `-prefix-fixed.log`, `-delivery-coverage.log` (todos con prefijo `/tmp/crono-navigation`). Este checkpoint local antecede a la Preview documentada abajo; Production no modificada. La prueba física de instalación y aceptación del usuario sigue abierta.


## Preview verificada

Fuente `46bea96`, despliegue **Ready** `dpl_ERXiiaqgdBCSfyGnmXPzhMPBRQAo`, URL técnica `https://crono-unidos-ixalqcv49-damianjure-5692s-projects.vercel.app`. Alias estable de la rama actualizado explícitamente; Google y APP_URL conservados solo en Preview, feedback por email apagado. Sin push, promoción ni cambios de Production, secretos, scopes OAuth o base de datos.

Brave con sesión real confirmó: ningún control de visualización en header, uno en Configuración, botón Instalar app, guía de siete pasos visible/cierre correcto; **no** se solicitó instalación real en el equipo. Captura `qa/navigation-settings-2026-10-20/preview-settings.png`.

Misma medición observacional clic→encabezado, una pasada después: Cronograma **1529 ms**, Personas **1454 ms**, Calendario **1170 ms**. Frente a 2130/1031/996 ms, **no demuestra una mejora uniforme de latencia real** (Cronograma bajó, otras rutas no). La dependencia serial se eliminó y el feedback visual es inmediato, pero red/servidor/RPC siguen influyendo; no adjudicar 33% de mejora de usuario al microbenchmark. La latencia sostenida requiere perfilado separado antes de cambiar consultas/infraestructura o agregar cachés privadas.


## Continuidad de Preview — contactos

El alias estable ahora sirve fuente `0bcb024`, despliegue `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc`, incorporando esta navegación y los contactos privados. No se repitió la medición de latencia ni la instalación física; las limitaciones anteriores siguen vigentes. Ver [checkpoint actual](../CONTACTOS-DIRECTORIO.md).
