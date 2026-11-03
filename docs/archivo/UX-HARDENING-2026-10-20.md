# Cierre de mejoras UX — 20/10/2026

Se implementan los seis hallazgos de [la auditoría complementaria](UX-AUDIT-2026-10-20.md), sin rediseño ni ampliación del PRD. Cambios locales en `codex/ui-audit-second-pass`; no promovidos a Production.

## Contrato vigente

| Hallazgo | Solución | Regresión |
|---|---|---|
| Error sin campo | Estado estructurado, mensaje español junto al control, `aria-invalid`/`aria-describedby` y foco al primer inválido; alerta global enfocable para errores generales. | Alta con nombre de espacios; reunión con zona IANA inválida; validación antes de DB. |
| Error del directorio pierde contexto | Formularios controlados conservan entradas; guardar devuelve estado en el mismo equipo. Éxito revalida datos; solo altas exitosas limpian campos. | Error de servidor simulado por unidad, denegación de permiso antes de escribir, valores/foco/URL conservados en E2E. |
| Teclado móvil incidental | Sin `autoFocus` nativo en el selector; foco por paso: Cancelar en layout móvil y búsqueda/nombre en desktop. Escape/cancelar mantiene retorno al disparador. | Abrir, elegir tipo y volver sin perder foco en ambos tamaños. |
| Filtros efímeros | Estado/orden/equipo visible en URL; búsqueda de nombre solo en `sessionStorage` por organización, cuenta y vista, con fallback de memoria. | Recarga, limpiar filtros, nombres ausentes de URL; logout borra solo el espacio propio. |
| Meta del navegador | `theme-color` sigue `resolvedTheme`: claro `#f1f5f7`, oscuro `#101e29`; sistema sigue disponible. | Comprobación de metas para ambos temas. No prueba de barra nativa física. |
| Hover táctil | Hover de tipos bajo `(hover:hover)`; foco/selección no dependen de hover. | Revisión de regla y recorrido de selector por teclado/mobile. |

## Privacidad y seguridad

- No se agregan permisos, tablas, migraciones, proveedores o APIs. Se conservan sesión, autorización en servidor, organización y RLS.
- El guardado no devuelve contraseñas ni datos de BD al cliente. Las credenciales incorrectas siguen produciendo el mismo mensaje genérico, sin revelar existencia de cuentas.
- Nombre buscado: máximo 100 caracteres, solo la pestaña, separado por organización/cuenta/vista. No es caché offline de personas, ni se guarda directorio/feedback/notas. Logout limpia el prefijo propio sin borrar preferencias de tema u otras apps. No se promete borrado entre pestañas independientes.
- Los filtros por nombre **no se comparten** en URL por privacidad; sí estado/orden/ID de equipo. Nombres de reuniones y contenido privado de popups no se incorporan a este nuevo estado.
- La History API para filtros usa estado `null`: Next mezcla su estado interno y actualiza `useSearchParams`. No trasladar este cambio al stack de detalles privados, que mantiene entradas de la misma URL deliberadamente.
- Se conservan los dos bordes señalados por el detector: aviso existente aprobado y cobertura semántica. No son dos correcciones funcionales pendientes.

## Verificación final local

- `npm run check`: lint, tipos, **335 tests /34 suites** y build aprobados en el código final.
- E2E base en Chrome instalado: **60 aprobadas /10 combinaciones no aplicables**, incluidos foco por paso, temas y limpieza de búsqueda al salir.
- E2E autenticadas: **34 aprobadas /1 no aplicable /1 timeout** en la corrida completa; el caso de edición parcial se repitió aislado en desktop y mobile: **2/2 aprobadas**, sin cambiar la aserción ni ampliar su timeout. En total quedan cubiertos los 35 casos aplicables, pero **no se afirma una corrida completa sin flaky**.
- La traza del timeout muestra el POST de agregar enlace todavía pendiente al vencer los 5 s; las acciones previas devolvieron 200. No demuestra error de permisos ni pérdida de campos. Sigue como limitación de estabilidad/latencia local, no como defecto resuelto por subir tiempos.
- TDD: helpers ausentes fallaron primero; cinco E2E nuevas fallaron contra el build anterior antes de reconstruir. La primera autenticada detectó History API (`__NA`): corregida a `null`, y ahora filtros/recarga/contexto están aprobados en ambos formatos.
- Revisión independiente de código aprobada; detectó y se corrigió pérdida de foco entre pasos al eliminar autofocus. La repetición base cubre ida/vuelta en ambos tamaños.
- Prefijo `/crono`: **8/8 aprobadas**. Total: **103 casos E2E aplicables verificados** (60 base +35 auth +8 prefijo), con la salvedad de repetición indicada; 11 combinaciones no aplicables.
- Cobertura configurada: statements **97,94%**, ramas **94,68%**, funciones **97,67%**, líneas **98,48%**. Es el conjunto instrumentado en `vitest.config.ts`, no cobertura global de toda UI. No se atribuye la CI de la Preview anterior a estos cambios locales.
- Verificación de viewport/DOM, axe y overflow en las suites; **no** sesión nueva de inspección visual física ni certificación WCAG global.

## Entorno de pruebas

El ejecutable Homebrew Supabase 2.101.0 y una copia aislada de esa misma versión fueron rechazados con SIGKILL; `codesign --verify` marcó firma inválida. No se firmó el archivo ni se desactivó Gatekeeper. CLI oficial **2.121.0** en caché npm aislada funciona y se usa solo para localizar el stack de pruebas existente. No se reiniciaron contenedores Bartolo ni se consultaron proyectos remotos.

Playwright no tiene descargado su Chromium headless en este host. La suite base debe apuntar al Chrome instalado (el runner autenticado ya lo detecta); no es un defecto de la app. Un intento sin esa variable falló antes de abrir el navegador y no cuenta como regresión funcional.

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run test:e2e -- --workers=2
npm exec --yes --package=supabase@2.121.0 -- sh -c 'node scripts/run-auth-e2e-local.mjs'
E2E_BASE_PATH=/crono npm exec --yes --package=supabase@2.121.0 -- sh -c 'node scripts/run-auth-e2e-local.mjs'
```

El runner valida localhost/puertos, no imprime credenciales y retira sus fixtures ficticias. Config local antigua produce avisos deprecados `inbucket`/`INBUCKET_URL` para v3; no se migró el entorno ni se cambió el CLI global como parte de UX.

## Límites de aceptación

No se afirma prueba física de teclado, barra nativa, instalación PWA iPhone/Android o piloto Wi-Fi. Google, Drive/Canva con destinatarios reales y otras integraciones mantienen sus gates anteriores. Los commits de cierre son locales; la Preview anterior no incluye estas correcciones hasta push/despliegue autorizado.

## Commits y entrega

- `64d0d02`: evidencia original de auditoría.
- `74ae517`: formularios recuperables, errores accesibles, directorio/filtros privados y regresiones.
- `e0030d1`: foco por paso, tema, hover táctil y regresiones.
- El cierre documental reúne guías y evidencia después de esas fuentes verificadas. Sin push ni despliegue nuevo; Production y la Preview anterior conservan sus versiones.
