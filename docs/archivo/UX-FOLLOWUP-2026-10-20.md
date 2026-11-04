# Seguimiento UX exploratorio — 20/10/2026

## Alcance aprobado e implementado localmente

- **P2 catálogo:** formularios controlados con respuesta local, errores por campo/foco y datos conservados tras validación o rechazo de persistencia. Incluye alta y edición; títulos, artista, proveedores, recurso/tipo, serie, predicador, descripción y estado activo. Solo el alta exitosa se limpia. Avisos de subida/eliminación/limpieza se conservan.
- **P3 navegación:** «Mi espacio» apunta a `/inicio`, ruta protegida por la autorización vigente. Anónimo continúa al acceso; no se inventa una página de perfil.
- **Primer uso:** Inicio prioriza preparar una reunión o consultar cronograma según `can_edit_meetings`; administrar accesos depende de `has_permission`. Si falla la consulta de permisos se muestra el límite de error existente, no se concede acceso ni se presenta un falso estado sin permisos.

No hay cambios de esquema, permisos, RLS, publicación/borrador, correos, datos remotos, paleta, tipografía ni dependencias. El catálogo mantiene `editorContext`, filtro de organización y la RPC de recursos no vinculados.

## Verificación

TDD: las siete nuevas pruebas de acción fallaron antes del cambio y aprobaron después; otras tres comprueban CTA de editor/lector y fallo de permisos. Las seis combinaciones E2E nuevas fallaron deliberadamente contra el build anterior, reproduciendo la ausencia del comportamiento. La primera pasada contra el cambio detectó reset nativo de checkbox/select y dos supuestos del harness: cerrar el formulario tras guardar y un enlace ambiguo en Más. Se bloqueó el reset nativo (limpieza de alta explícita), se adaptó la apertura condicional y se acotó el enlace a su navegación. No se aflojaron aserciones ni timeouts.

**Pasada completa reconstruida: 41 E2E autenticadas aprobadas /1 combinación desktop no aplicable, sin retries.** Las seis nuevas combinaciones verifican recuperación de alta/edición, ambos proveedores, tipo de recurso, checkbox, foco y sección, reset de alta exitosa, Mi espacio/anon y CTA. Axe sin violaciones en Inicio y error de catálogo desktop/mobile; cuatro capturas revisadas en `qa/ux-followup-2026-10-20/`. No certifica toda la app ni reemplaza PWA física. **60 E2E base +8 prefijo `/crono` aprobadas**, sin retries: **109 E2E aplicables**, 11 combinaciones no aplicables en total. Chrome con emulación mobile, no teléfonos físicos. Datos ficticios y archivos QA retirados mediante teardown local.

Lint/tipos/build aprobados; **345 tests /36 suites**. Cobertura del conjunto crítico configurado: **98,48% líneas /94,68% ramas**, no cobertura integral de UI. Revisión de código independiente: sin hallazgos accionables, sujeta al cierre E2E.

Logs locales sin secretos: `/tmp/crono-followup-check-final.log`, `/tmp/crono-followup-coverage.log`, `/tmp/crono-followup-auth.log`. Pruebas usan exclusivamente Supabase local y datos ficticios; no implican validación de Google real.

## Google y entrega

Retoma y bloqueos concretos en [GOOGLE-AUTH](../GOOGLE-AUTH.md). No duplicar cliente ni generar un secreto aleatorio: Google lo emite. Habilitación y prueba real pendientes, separadas de estas mejoras UX. Sin push, nueva Preview ni promoción a Production.


## Reversibilidad y unidades de entrega

La documentación de Google se entrega separada de la reparación UX. Revertir el seguimiento UX restaura únicamente formulario/acciones/parser de catálogo, enlace de cuenta e Inicio con sus pruebas y guías; no hay migración ni datos remotos para deshacer. La unidad de formularios supera el presupuesto orientativo de 400 líneas por integrar UI, contrato servidor, recuperación y regresiones en un cambio coherente; no se redujo legibilidad ni se separaron pruebas del comportamiento. No se creó PR ni se pusheó.
