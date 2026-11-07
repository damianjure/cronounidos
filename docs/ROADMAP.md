# Roadmap de desarrollo para Codex

> **Evolución posterior — 23/10/2026:** ver [Roadmap v2](ROADMAP-V2.md). Dirección prioritaria aprobada; plan documentado sin implementación. Este archivo conserva los sprints y checkpoints históricos; el estado vigente está en [STATUS.md](STATUS.md).

Cada sprint termina con código ejecutable, commits, migraciones reproducibles y pruebas.

## Seguimiento — auditoría UX/UI, slices 0–9 (04–05/11/2026)

El trabajo de auditoría UX se llevó a cabo en la rama `feat/ux-audit-fixes-2` como mantenimiento, no como implementación del Roadmap V2. Los slices 0–9 fueron incorporados a `main` por PR #139; sus pruebas, límites y verificaciones pendientes están en [STATUS.md](STATUS.md) y [UX-AUDIT-CONTINUATION.md](archivo/UX-AUDIT-CONTINUATION.md). La certificación visual del simulador/PWA y E2E mobile/desktop sigue pendiente. El merge no acredita aplicación de migraciones remotas ni despliegue verificado.

## Sprint 0 — Proyecto base (cerrado)
Next.js App Router TS strict; Tailwind/shadcn, dnd-kit; estructura limpia; tema light/dark/system; navegación Mobile + Desktop, selector de previsualización solo desktop; PWA manifest, íconos y caché prudente; .env.example y README.

## Sprint 1 — Datos y autorización (cerrado)
Migrations Supabase: org/personas/usuarios/equipos/roles/permisos; reuniones y versiones; bloques, contenidos y asignaciones. Auth email con aprobación y altas/invitaciones. RLS por administrador, planificador, responsable, integrante e invitado; seeds ficticios y tests de aislamiento.

## Sprint 2 — Editor (cerrado funcionalmente; ver `archivo/SPRINT-2-CLOSURE.md`)
Crear/editar/publicar/duplicar reuniones con selección de datos y confirmaciones reseteadas; editor timeline drag táctil/mouse/teclado y recálculo; bloques configurables por instancia/plantilla con notas/URLs; A&A con músicos y canciones, mensajes, anuncios, recursos, subactividades paralelas.

## Sprint 3 — Equipos y cobertura (cerrado funcionalmente; ver `archivo/SPRINT-3-CLOSURE.md`)
Confirmaciones manuales individuales/masivas, rechazo y reemplazo con historial; conflictos con excepción; calendario mensual con indicador tipo+estado, roles críticos, próximas 3 reuniones; matriz de cobertura de equipos y roles.

## Sprint 4 — Publicación y Modo en vivo (cerrado funcionalmente; ver `archivo/SPRINT-4.md`)
Mantener borrador y publicado separados; vista pública mínima. Operación con cronómetro, hora real vs prevista, ETA, estado en vivo y próximo bloque; sincronización y tolerancia a reconexiones.

## Sprint 5 — Feedback y salida a producción (implementado y Production operativa; aceptación física/piloto pendiente; ver `archivo/SPRINT-5.md`)
Cierre de reunión, generación idempotente de feedback a +10 min, avisos in-app y email cuando esté configurado; formulario breve y panel estrictamente admin. Pruebas RLS, mobile/desktop, performance y accesibilidad. Integrar Vercel y entorno de producción.

## Definition of Done
Lint + typecheck + tests + build; migraciones versionadas y pruebas RLS; pruebas funcionales con demo; sin secretos o datos reales en código. Documentar cualquier decisión nueva antes de cambiar el alcance.

## Mantenimiento de UX — 20/10/2026

Reparación autorizada de seis hallazgos de auditoría: recuperación de errores/foco, directorio persistente y tema/hover. No es un sprint adicional ni reabre funciones cerradas; la aceptación física/piloto del Sprint 5 sigue pendiente. [Cierre y pruebas](archivo/UX-HARDENING-2026-10-20.md).

## Seguimiento autorizado — directorio y accesos, 20/10/2026

- Contactos opcionales privados: implementados, probados y desplegados con autorización: Supabase compartido + Preview `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc`. Aplicación Production sin promoción. No modifica el cierre histórico de sprints.
- Siguiente unidad: mejorar recuperación de formularios y claridad del flujo de invitaciones/accesos; aún pendiente, sin afirmar entrega de correos a partir de membresías pendientes.
- Detalle y evidencia: `CONTACTOS-DIRECTORIO.md` y `STATUS.md`.


## Próxima unidad — alta unificada, 21/10/2026

Auditoría enfocada completada; no cambia cierres históricos. Antes de nuevas opciones de acceso: separar Editor de contactos, modelar funciones habituales múltiples por persona/equipo, implementar alta transaccional y recuperación de invitaciones. Después: layout de acciones/calendario, fechas locales y optimización solo medida. Todas son tareas pendientes, no cambios ya entregados. [Informe y tareas](archivo/UX-SKILLS-REVIEW-2026-10-21.md).


## Estudio UX/UI integral — 21/10/2026

[Wireframes y revisión integral](archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md): 27 pantallas/tareas con antes/después desktop/móvil. Propuesta pendiente de revisión, no modifica requisitos aprobados ni declara implementados Alta unificada, Editor o funciones múltiples. Se conservan marca, permisos, publicación y privacidad. Sprints históricos sin cambios; no hay despliegue en esta pasada.


## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.

## Seguimiento UX post-MVP — 21/10/2026
T1–T8 del informe UX completados y verificados en Preview, con seis migraciones compartidas autorizadas. No es una promoción automática a Production ni reemplaza aceptación física. [Cierre](archivo/CIERRE-UX-2026-10-21.md).

## Olas de mejora 1–3 — 22/10/2026
Implementadas, activadas en el Supabase compartido y en Preview (sin Production). Detalle en `STATUS.md` y en los logbooks `odd/tasks/ola-1-ux.md`, `odd/tasks/ola-2-avisos-disponibilidad.md` y `odd/tasks/ola-3.md`.

## Modo en vivo v2 y puntualidad — 22/10/2026
Implementado, activado en el Supabase compartido y en Preview; pendiente de pruebas del propietario y de merge a `main`. [Guía](MODO-EN-VIVO-V2.md).

## Pendientes posteriores
- **Pantalla «Sesión cerrada» con «Ingresar»** (pedido 05/11/2026): commit `7329ffb` en `main`; falta prueba visual autenticada y verificar despliegue. Ver `STATUS.md`.
- **Invitaciones sin fricción — bloque de dos pedidos** (05/11/2026, construido en la rama local; faltan verificaciones y pasos de release): (a) la persona invitada confirma o propone sus equipos al entrar, y queda pendiente hasta que admin o responsable lo valide; (b) admins y encargados invitados quedan vinculados a su persona y a los equipos de la invitación sin pasos extra, solo con email verificado y sin mezclar permiso con pertenencia. Alcance y límites en `STATUS.md`.
- **Menú de cuenta en el topbar** (acordado 05/11/2026): ícono de persona con «Mi espacio», «Mis datos» y «Cerrar sesión»; ver `STATUS.md`.
- ~~Llevar `codex/ui-audit-second-pass` y `codex/live-mode-v2` a `main` y a Production~~ — hecho el 22/10/2026 (`243087c`).
- **Huecos entre actividades** (pedido del propietario, 22/10/2026): poder dejar tiempo «libre» o «sin actividad» en el cronograma, sobre todo para programas de eventos, sin afectar las reuniones que hoy son continuas.
- **Invitados de una sola vez** (pedido del propietario, 22/10/2026): cargar oradores, predicadores o conferencistas como responsables de una actividad sin que sean usuarios ni personas permanentes del directorio.
- Tablero de puntualidad entre reuniones.
- Actualizaciones mayores por separado: TypeScript 7, ESLint 10, temporal-polyfill 1.0.
- Notificaciones push para mensajes en vivo (hoy solo con la app abierta).
- Aceptación física de la PWA en Android e iPhone.
