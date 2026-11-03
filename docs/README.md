# Documentación de Crono US

Empezá por [STATUS.md](STATUS.md): distingue lo desplegado, las reparaciones locales y lo pendiente de aceptación; [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md) conserva el registro fechado completo. El propietario retomó la implementación después de la pausa del 28/10; [Continuidad del 28/10](CONTINUIDAD-CODEX-2026-10-28.md) conserva aquel cierre histórico, no una prohibición vigente de trabajar localmente. El resto se agrupa por tema. Los documentos con fecha en el nombre son registros de una pasada concreta, no se reescriben.

## Verificación vigente

- [Informe del proyecto — 03/11](INFORME-PROYECTO-2026-11-03.md): panorama contrastado con el código de `main` (`f51c430`): arquitectura, seguridad, calidad con cifras medidas ese día, estado de entrega, hallazgos priorizados y qué documentos leer. Cada dato lleva su etiqueta de evidencia.
- [Último sprint — traspaso técnico para Claude](ULTIMO-SPRINT.md): reparaciones locales, evidencia, commits/cambios sin guardar, migraciones, pendientes y gates para preparar Production. No es autorización ni constancia de deploy.
- [Cierre de pendientes locales 29/10](CIERRE-PENDIENTES-LOCALES-2026-10-29.md): teardown E2E reconstruido, suites autenticada, `/crono` y pública, cobertura, build y `npm audit` sobre `a60d971`; sin push ni deploy.
- [Gates A/B de producción 29/10](GATES-AB-PRODUCCION-2026-10-29.md): inventario solo lectura de Vercel y Supabase; ledger 83 = `main`, 23 pendientes; respaldo pendiente del propietario.
- [Runbook de la ventana de release](RUNBOOK-VENTANA-RELEASE.md): ensayo de upgrade 83→106 desde el estado de `main`, orden migrar-primero, secuencia, rollback y precondiciones del PR #31.

- [Limpieza y regresión funcional — 29/10](CIERRE-LIMPIEZA-REGRESION-2026-10-29.md): código colgado retirado, permisos/vivo/feedback/scheduler reales y explicación del gate previo a publicar.

- [Auditoría: navegador y API reales — 29/10](VALIDACION-LOCAL-AUDITORIA-2026-10-29.md): actualización del stack descartable, regresiones PostgREST y aislamiento offline; límites de E2E CLI y PWA física.
- Las cifras y los «pendiente/sin implementar» de cierres anteriores describen su fecha y rama; para decidir qué falta hoy, usar STATUS, no sumar esos pendientes históricos automáticamente.

## Producto y decisiones
- [Rediseño: qué queda del handoff](ULTIMO-ULTIMO-ULTIMO.md): corte del 01/11 con las fases pendientes y las decisiones abiertas del propietario; nombre provisorio y fases 2–5 ya implementadas (ver hallazgo H9 del informe).
- [Kit del piloto físico — 28/10](PILOTO-FISICO-2026-10-28.md): preparación, recorrido, medición de latencia por video y planilla para probar Production con voluntarios reales.
- [Diagramas para explicar Crono](diagramas/crono-roles-2026-10-28/README.md): grafo por roles y mapa en ocho paneles, con imagen y fuente editable; objetivo acordado, no prueba de implementación.
- [Continuidad Códex — 28/10](CONTINUIDAD-CODEX-2026-10-28.md): cierre, acuerdos vigentes, pendientes reales y cómo retomar sin implementar por inferencia.
- [Roadmap de continuidad](ROADMAP-UNIFICACION-CODEX.md): mapa de alcance U1–U15 más tareas/PDF y gates técnicos futuros; no autorización de ejecución.
- [Referencias visuales y PDFs conservados](design/crono-azul-pdf/README.md): imágenes con alcance de aprobación, fuentes y hashes; no depende de localhost.
- [Sistema de diseño](../DESIGN.md): documento único de diseño y UI; identidad azul PDF, tokens por función y reglas. Los valores servidos están en `src/app/tokens.css`.
- [Unificación Códex](UNIFICACION-CODEX.md): base editable que compara PDFs objetivo, código existente y decisiones; separa construcción aprobada, postergado/reemplazado y dudas pendientes.
- [Pendientes para seguir (27/10)](PENDIENTES-2026-10-27.md): registro histórico de lo que quedaba tras aquel plan; para el cierre vigente usar Continuidad del 28/10.
- [Plan de próximos pasos](PLAN-PROXIMOS-PASOS-2026-10-26.md): síntesis de tres revisiones (dos agentes, cinco subagentes y un debate con benchmark de mercado); veredicto, decisiones pendientes, orden de trabajo, lo congelado y guion del piloto. Propuesta sin código.
- [Matriz consolidada de módulos y permisos](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md): lectura corta de C01–C62, publicaciones/colaboradores con alcance/audiencia/vigencia, perfiles y pendientes; acuerdos de producto, no funciones implementadas.
- [Escenario y backline — ficha de alcance](ESCENARIO-MODULO-ALCANCE-2026-10-26.md): área activable por producción/responsable autorizado, publicación antes/durante vivo y avisos Crono/email; diseño técnico pendiente.
- [Multimedia y visuales — ficha de alcance](MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md): módulo propio, publicación antes/durante vivo por responsable/colaboradores y avisos Crono/email; diseño técnico pendiente.
- [Stream — ficha de alcance](STREAM-MODULO-ALCANCE-2026-10-26.md): transmisión/cámaras/audio, publicación técnica antes/durante vivo por responsable/colaboradores autorizados y avisos Crono/email; diseño técnico pendiente.
- [Sonido — ficha de alcance](SONIDO-MODULO-ALCANCE-2026-10-26.md): sala/monitores, publicación técnica autónoma antes/durante vivo, avisos Crono/email y separación del audio de Stream; diseño técnico pendiente.
- [Música y músicos — ficha de alcance](MUSICA-MODULO-ALCANCE-2026-10-26.md): autonomía de preparación/publicación del área, audiencia de avisos Crono/email y límites de primera entrega; implementación pendiente.
- [Módulos, roles y permisos — primera iteración](MODULOS-ROLES-Y-PERMISOS-2026-10-26.md): fuentes de eventos, perfiles de toda la aplicación y criterios confirmados para Pastor, Escenario y producción temporal; matriz propuesta y pendientes explícitos.
- [Mapa visual de la aplicación actual](design/mapa-crono-us-2026-10-26/README.md): lámina de ocho paneles basada en la referencia del propietario, sin trasladar sus funciones musicales futuras al inventario actual.
- [Presentación para técnica y producción](PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md): qué hace Crono US, ventajas concretas y límites; funciones actuales separadas del roadmap.
- [Análisis de próxima fase](PROXIMA-FASE-ANALISIS-2026-10-26.md): pendientes, funciones todavía no implementadas y sugerencias priorizadas; no autoriza código ni despliegues.
- [PRD.md](PRD.md): alcance del MVP aprobado.
- [DECISIONS.md](DECISIONS.md): decisiones y su motivo.
- [ROADMAP-V2.md](ROADMAP-V2.md): dirección aprobada para lo que sigue. [ROADMAP.md](ROADMAP.md) es el plan original (historial).
- [ROADMAP-PILOTO-2026-10-27.md](ROADMAP-PILOTO-2026-10-27.md): antecedente de 15 unidades U1–U15 para construir el piloto, con dependencias y riesgo.
- [EVOLUCION-CRONO-ANALISIS-2026-10-23.md](EVOLUCION-CRONO-ANALISIS-2026-10-23.md) e [investigacion/crono-us/](investigacion/crono-us/00-indice-crono-us-2026-10-23.md): investigación de producto y navegación (propuestas, no aprobadas).

## Arquitectura y datos
- [ARCHITECTURE.md](ARCHITECTURE.md), [DATABASE.md](DATABASE.md), [IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md), [PERFORMANCE.md](PERFORMANCE.md), [CARGA-Y-CONCURRENCIA-2026-10-26.md](CARGA-Y-CONCURRENCIA-2026-10-26.md).
- [DATOS-DEMO.md](DATOS-DEMO.md): datos ficticios de demostración.

## Operación y lanzamiento
- [SETUP.md](SETUP.md), [DOMINIO-UNIDOS-DIGITAL.md](DOMINIO-UNIDOS-DIGITAL.md), [EMAIL.md](EMAIL.md), [GOOGLE-AUTH.md](GOOGLE-AUTH.md).
- [PRODUCCION-CHECKLIST.md](PRODUCCION-CHECKLIST.md), [PRODUCTION-RELEASE.md](PRODUCTION-RELEASE.md), [RECUPERACION.md](RECUPERACION.md).

## Funciones
- Editor: [DESKTOP-EDITOR.md](DESKTOP-EDITOR.md), [MOBILE-UX.md](MOBILE-UX.md), [EDITOR-CONTACTOS-2026-10-21.md](EDITOR-CONTACTOS-2026-10-21.md).
- Directorio y equipos: [CONTACTOS-DIRECTORIO.md](CONTACTOS-DIRECTORIO.md), [DIRECTORIO-EQUIPOS.md](DIRECTORIO-EQUIPOS.md), [FUNCIONES-EQUIPO-2026-10-21.md](FUNCIONES-EQUIPO-2026-10-21.md).
- Recursos y canciones: [RECURSOS-Y-CANCIONES.md](RECURSOS-Y-CANCIONES.md).
- Modo en vivo: [MODO-EN-VIVO-V2.md](MODO-EN-VIVO-V2.md), [LATENCIA-EN-VIVO-BASELINE.md](LATENCIA-EN-VIVO-BASELINE.md).

## Diseño y UX
- Sistema de diseño: [../DESIGN.md](../DESIGN.md) (único documento vigente). Historial: [GUIA-VISUAL.md](GUIA-VISUAL.md), [MATRIZ-UI.md](MATRIZ-UI.md).
- Textos de la interfaz: [REVISION-TEXTOS-2026-10-30.md](REVISION-TEXTOS-2026-10-30.md) (reglas de redacción y terminología unificada).
- Auditorías y cierres: [UX-HARDENING-2026-10-20.md](UX-HARDENING-2026-10-20.md), [CIERRE-UX-2026-10-21.md](CIERRE-UX-2026-10-21.md), [UI-SECOND-PASS.md](UI-SECOND-PASS.md).

## Historial de sprints y revisiones
- Sprints: [0–1](SPRINTS-0-1.md), [2](SPRINT-2.md) ([cierre](SPRINT-2-CLOSURE.md)), [3](SPRINT-3.md) ([cierre](SPRINT-3-CLOSURE.md)), [4](SPRINT-4.md), [5](SPRINT-5.md).
- Revisiones: [2026-10-15](REVIEW-2026-10-15.md), [2026-10-17](REVIEW-2026-10-17.md), [2026-10-17 (Codex)](REVIEW-2026-10-17-CODEX.md).
- Evidencia de QA: carpetas bajo [qa/](qa/).
