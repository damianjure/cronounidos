# Segunda pasada UI — Crono US

**Preview lista para revisión del propietario; no promovida a Production.** [Abrir Preview](https://crono-unidos-b8gss5ukd-damianjure-5692s-projects.vercel.app/ingresar). Cierre documentado: 20/10/2026.

## Alcance aprobado

Continuación de Audit/Critique y wireframes antes/después: opción 1B (todos los hallazgos) y 2A (panel lateral desktop). Se preservan colores/fuentes del producto y los popups anidados mobile. No agrega integraciones ni funciones fuera del alcance.

- Acceso: sin navegación interna que distraiga; enlaces secundarios de 44 px; pista de contraseña solo al crear/actualizar, sin cambiar validación.
- Campos: token de borde específico para controles, ≥3:1 contra su fondo en ambos temas, entrada de 16 px.
- Navegación: sección activa también en sus subrutas, sin confundir prefijos similares.
- Cronograma: próximas/historial, búsqueda literal, estado, 25 filas y navegación con filtros conservados. Canceladas/finalizadas en historial.
- Calendario: día seleccionable, agenda legible con nombre/hora/cobertura y estados; agrupación de eventos en una pasada. En mobile el mes muestra cantidad por día en lugar de desplegar decenas de puntos/filas; los nombres y enlaces completos se consultan en la agenda seleccionada.
- Consulta: desktop muestra detalle lateral no modal sin tapar la agenda; mobile conserva diálogo y navegación anidada. Volver restaura el foco en el control que abrió el nivel; cerrar vuelve a la actividad.

## Datos y seguridad

Migración `20261019225806_meeting_list_revision_projection.sql`: vista de lectura `security_invoker=true`, SELECT solo para authenticated, sin notas, responsables ni datos personales. Usa RLS de meetings/revisions. Revisión publicada tiene prioridad; solo un borrador inicial toma título/fecha/hora de la revisión vigente. No modifica reuniones existentes ni las políticas. Pruebas: admin, integrante, pendiente, otra organización, anon, ACL de escritura y borrador privado posterior a publicación.

Aplicada localmente y remotamente con autorización del propietario, tras pruebas y dry-run de un único pendiente. Remoto confirmado: 36 migraciones, security_invoker=true, anon SELECT=false, authenticated SELECT=true/UPDATE=false, publicado primero, 0 tablas públicas sin RLS. Advisor conserva advertencias de RPC SECURITY DEFINER ya cubiertas por tests de contrato y tablas privadas deny-by-default; no indica nueva vista insegura. [Advertencia HIBP previa](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) sigue limitada por plan; no se contrató ni cambió nada. Preview/Production comparten Supabase, y la app se desplegó únicamente en Preview para revisar.

## Verificación

- TDD: helper ausente y dos E2E desktop fallaron antes de implementar/reconstruir.
- Lint, tipos, 328 tests/31 suites y build verdes; cobertura configurada de líneas 98,47%, ramas 94,68%. No significa cobertura completa de UI. Runtime audit: 0 vulnerabilidades. Base Chrome final: 54 aprobadas, 10 combinaciones no aplicables.
- Autenticadas finales: 29 aprobadas, 1 combinación no aplicable. Incluye RLS/privacidad, Storage, confirmaciones, calendario, filtros/paginación, rollback del editor y vivo/Realtime. Expectativas anteriores adaptadas a región lateral desktop, búsqueda y canceladas en historial; no se eliminaron verificaciones de permisos.
- Prefijo: primer intento 7/8 por carrera de instalación inicial del SW con logout; se espera ready antes de insertar caches ficticias, como en la prueba base, conservando la aserción exacta de limpieza. Reejecución 8/8 aprobada. Verifica logout con SW ya instalado, no una instalación concurrente; solo se precachean recursos públicos. Ajuste visual posterior del calendario revalidado por las 29 autenticadas finales y las 8 de prefijo en CI.
- Revisión visual: capturas de ingreso ambos temas/desktop/mobile y detalle lateral desktop; recorrido móvil en navegador integrado con Atrás restaurando foco en Equipo. Calendario autenticado captura nombre/hora/cobertura. No equivale a dispositivos físicos.
- Revisión independiente de código: aprobada, sin hallazgos pendientes; E2E finales completadas.
- Microbenchmark sintético Node, 31 días/10.000 eventos ficticios/50 vueltas: mediana de filtros repetidos 2,734 ms; agrupación Map 0,215 ms; conteos iguales. No representa Core Web Vitals ni velocidad real en teléfonos.

## Entrega y aceptación

- Commits funcionales: `9f9ddda` (proyección/filtros y RLS), `ffe3b71` (consulta/acceso/calendario), `db158fe` (mes mobile compacto y sincronización del test SW).
- Preview **Ready**, `dpl_DjomnBv7Q59a3mzZJVw4bGh9JXBM`, fuente `db158fe`. Login HTTP 200 con acceso autorizado Vercel; shell de acceso presente y sin navegación interna; demo 200 y cronograma sin sesión app 307. Protección Vercel conservada; no se crearon usuarios remotos de QA en esta pasada.
- [CI 39340578203](https://github.com/damianjure/cronounidos/actions/runs/39340578203) aprobada: 328 tests, 53 base directas +1 al reintento, 29 autenticadas y 8 prefijo; 11 combinaciones no aplicables. **Un flaky**: timeout de `openMobileEdit` en duplicar sin notas, aprobado al retry; local base 54/54. No se declara CI sin reintentos ni se cambió el test para esconderlo.
- `main` sigue en `3715f73`; Production no se reemplazó. Revisar ingreso, listado/filtros, calendario con varios eventos y detalles anidados en Preview antes de autorizar la promoción.
- Rollback UI: revertir los tres commits funcionales sin tocar reuniones. La vista aditiva puede permanecer sin consumidores; no eliminarla mientras haya una Preview que la use. No resetear ni ejecutar seed remoto.

## Límites

El launcher Impeccable no es ejecutable (126); se leyeron sus playbooks directamente, sin reparar la instalación o declarar que su detector pasó. No se ejecutó Lighthouse en esta pasada. PWA física Android/iPhone, piloto Wi-Fi real y aceptación humana siguen pendientes. No se enviaron correos ni se tocaron personas reales. Google, WhatsApp y ProPresenter fuera de esta pasada. No se reemplaza Production sin revisión de Preview.

## Continuación local — 20/10/2026

El propietario autorizó reparar los seis hallazgos de la auditoría complementaria y actualizar guías. El [cierre UX posterior](archivo/UX-HARDENING-2026-10-20.md) describe esas correcciones y su verificación, independientes de la fuente `db158fe` desplegada en la Preview citada arriba. No se atribuyen a ese despliegue cambios todavía locales.
