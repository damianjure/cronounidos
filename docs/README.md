# Documentación de Crono US

Índice de `docs/`, ordenado por uso. Las reglas de trabajo están en [AGENTS.md](../AGENTS.md); la visión general del repositorio, en el [README](../README.md).

**Empezá por tres archivos:** [STATUS.md](STATUS.md) (qué está hecho y publicado), [PENDIENTES.md](PENDIENTES.md) (qué falta, por prioridad y por tema) y [DECISIONS.md](DECISIONS.md) (qué se decidió y por qué). Lo anterior a cada uno está en sus historiales: [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md) y [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

Los documentos con fecha en el nombre son registros de una pasada concreta: no se reescriben, y que un documento exista no prueba que lo que propone esté construido. Para el estado de hoy, usar STATUS.

## Vigentes

Se leen y se actualizan con cada cambio.

| Documento | Para qué sirve |
| --- | --- |
| [STATUS.md](STATUS.md) | Estado actual: lo publicado, lo fusionado y lo probado, con su verificación. |
| [PENDIENTES.md](PENDIENTES.md) | Lista única de lo que falta: «Ahora», temas y «Por verificar». |
| [DECISIONS.md](DECISIONS.md) | Decisiones del propietario y su motivo. |
| [PRD.md](PRD.md) | Alcance aprobado del MVP. |
| [ROADMAP-V2.md](ROADMAP-V2.md) | Dirección aprobada para lo que sigue (el [ROADMAP.md](ROADMAP.md) original se conserva como historial de sprints). |
| [ROLES-V2.md](ROLES-V2.md) | Roles y accesos vigentes, con diagramas. |
| [../DESIGN.md](../DESIGN.md) | Sistema de diseño y reglas de UI; único documento de diseño. Los valores servidos están en `src/app/tokens.css`. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitectura de la aplicación. |
| [Contexto](architecture/c4-context.md) y [contenedores](architecture/c4-containers.md) | Quién usa Crono, cómo se conectan sus partes y dónde empieza cada módulo en el código. |
| [DATABASE.md](DATABASE.md) | Esquema, migraciones y funciones de la base. |
| [SETUP.md](SETUP.md) | Cómo montar un entorno. |
| [RECUPERACION.md](RECUPERACION.md) | Recuperación y operación. |
| [RUNBOOK-V2.md](RUNBOOK-V2.md) | Pasos para publicar V2 en producción (no autoriza ejecutar nada). |
| [EMAIL.md](EMAIL.md), [GOOGLE-AUTH.md](GOOGLE-AUTH.md), [DOMINIO-UNIDOS-DIGITAL.md](DOMINIO-UNIDOS-DIGITAL.md) | Correo, ingreso con Google y dominio. |
| [PERFORMANCE.md](PERFORMANCE.md) | Línea base de rendimiento y mejoras medidas. |
| [DATOS-DEMO.md](DATOS-DEMO.md) | Datos ficticios de demostración. |
| [MODO-EN-VIVO-V2.md](MODO-EN-VIVO-V2.md), [RECURSOS-Y-CANCIONES.md](RECURSOS-Y-CANCIONES.md) | Modo en vivo y recursos/canciones. |
| [CONTACTOS-DIRECTORIO.md](CONTACTOS-DIRECTORIO.md), [DIRECTORIO-EQUIPOS.md](DIRECTORIO-EQUIPOS.md) | Directorio de personas y equipos. |
| [MOBILE-UX.md](MOBILE-UX.md) | Complemento de interacción móvil enlazado desde DESIGN. |
| [REFACTOR-ARCHIVOS-GRANDES.md](REFACTOR-ARCHIVOS-GRANDES.md) | Plan para partir `meeting-editor.tsx`, `live-console.tsx` y `globals.css`. |

### Planes en marcha

| Documento | Para qué sirve |
| --- | --- |
| [PLAN-UI-UX.md](PLAN-UI-UX.md) | Plan UI/UX por pantalla, medido (17/12/2026): tandas, estado y cómo se trabaja cada una. |
| [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md) | Revisión final en un celular real con todos los roles; se corre al decir «hacer prueba con celular». |
| [PLAN-MEJORAS-VISUALES.md](PLAN-MEJORAS-VISUALES.md) | Las mejoras visuales E1–E9 (terminadas el 08/12/2026). |
| [PLAN-REORDENAR-APP.md](PLAN-REORDENAR-APP.md) | Plan de «Crono reordenada» (decisiones del 25/11/2026). |
| [PLAN-UI-CELULAR.md](PLAN-UI-CELULAR.md) y [CHECKLIST-PRUEBAS-UI-CELULAR.md](CHECKLIST-PRUEBAS-UI-CELULAR.md) | Construcción de la UI en el celular y lista de pruebas a mano. |
| [PLAN-PASADA-ANDROID.md](PLAN-PASADA-ANDROID.md), [PLAN-PASADA-ANDROID-2.md](PLAN-PASADA-ANDROID-2.md) | Método de la pasada en Android; lo usan `scripts/pasada-adb.sh` y `scripts/fixtures/pasada-android.mjs`. |
| [PLAN-PUBLICACION-JERARQUIA.md](PLAN-PUBLICACION-JERARQUIA.md) | Plan de publicación de `feat/jerarquia-piloto` (ejecutado el 05–07/12/2026; queda como registro). |

## Referencias

Antecedentes que se consultan al construir; no son estado actual.

- **Producto** ([`producto/`](producto/)): fichas de alcance por módulo ([Música](producto/MUSICA-MODULO-ALCANCE-2026-10-26.md), [Sonido](producto/SONIDO-MODULO-ALCANCE-2026-10-26.md), [Stream](producto/STREAM-MODULO-ALCANCE-2026-10-26.md), [Multimedia](producto/MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md), [Escenario](producto/ESCENARIO-MODULO-ALCANCE-2026-10-26.md)); la [matriz de módulos y permisos](producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md) (con la propuesta completa como anexo); el [plan de contraseñas](producto/PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md) (con el plan previo como anexo); [próximos pasos](producto/PLAN-PROXIMOS-PASOS-2026-10-26.md), [próxima fase](producto/PROXIMA-FASE-ANALISIS-2026-10-26.md), [piloto](producto/ROADMAP-PILOTO-2026-10-27.md) y [diagramas por rol](producto/diagramas/crono-roles-2026-10-28/README.md). Son acuerdos o propuestas.
- **Flujos de usuario** ([`flujos/`](flujos/README.md)): diagramas de los recorridos por rol y [auditoría de flujos](auditoria-flujos/README.md) del 03/12/2026.
- **Mapa de pantallas** ([`referencias/mapa-pantallas.md`](referencias/mapa-pantallas.md)): una ficha por ruta (del 25/11/2026, con las rutas redirigidas marcadas el 08/12/2026).
- **Referencias de Tecnoiglesia** ([`referencias/tecnoiglesia/`](referencias/tecnoiglesia/IDEA.md), [REFERENCIA-DESKTOP-TECNOIGLESIA.md](REFERENCIA-DESKTOP-TECNOIGLESIA.md)): la app de comparación y su revisión de UX; [DESKTOP-EDITOR.md](DESKTOP-EDITOR.md) es el cierre histórico del editor de escritorio.
- **Antecedentes de diseño y plan:** [UNIFICACION-CODEX.md](UNIFICACION-CODEX.md) (acuerdos A01–A65), [GUIA-VISUAL.md](GUIA-VISUAL.md) y [BOOTSTRAP-DESIGN.md](BOOTSTRAP-DESIGN.md) (históricos; vale DESIGN.md), [MATRIZ-UI.md](MATRIZ-UI.md), [MATRIZ-EVIDENCIA.md](MATRIZ-EVIDENCIA.md), [V2-PLAN-ETAPA-1.md](V2-PLAN-ETAPA-1.md) y [V2-PLAN-ETAPAS-12-21.md](V2-PLAN-ETAPAS-12-21.md).
- **Investigación y propuestas:** [`investigacion/`](investigacion/crono-us/00-indice-crono-us-2026-10-23.md), [`briefs/`](briefs/ALTA-UNIFICADA-2026-10-21.md), [`redisenio-2026-10/`](redisenio-2026-10/HANDOFF.md) y [`wireframes/`](wireframes/). Son antecedentes: no inferir aprobación ni implementación.
- **Pruebas por rol:** [ruta de revisión por roles](pruebas/RUTA-REVISION-POR-ROLES.md).

## Evidencia

Capturas, mediciones e informes fechados; se conservan como prueba de cada pasada y no se reescriben.

- **[Crono-Docu](https://github.com/damianjure/Crono-Docu)** (repo aparte, desde el 16/12/2026): `informes/`, un informe por pasada de revisión (panorama del 03/11, pasadas de Android, auditorías de UX, relevamiento de UI en el celular) con sus capturas, y `qa/`, la auditoría de UX de escritorio del 03/11 y el inventario del 02/11. Se mudaron porque eran 110 de los 150 MB del repo. Los informes y capturas nuevos van ahí, no acá.
- [`auditoria-pantallas/`](auditoria-pantallas/05-informe-final.md): informes 05 a 18 de la auditoría de pantallas (reunión, Puestos, Nueva reunión, Equipo, Mi área, pruebas por rol, plan de acortar pantallas, rutas a retirar y análisis posterior a la publicación); `evidencia/` y `wireframes-pantallas-largas/` guardan las capturas y mediciones (más de mil archivos).
- `v2turbo-img/`: imágenes de [v2turbo.md](archivo/v2turbo.md).

## Archivo

[`archivo/`](archivo/): registros de pasadas ya cerradas. Solo lectura; para el estado de hoy usar STATUS.

- **Cierres y sprints:** [sprints 0–5](archivo/SPRINTS-0-1.md), [ULTIMO-SPRINT.md](archivo/ULTIMO-SPRINT.md), [cierres de octubre](archivo/CIERRE-PENDIENTES-LOCALES-2026-10-29.md), [revisiones](archivo/REVIEW-2026-10-15.md) y [continuidad Códex](archivo/CONTINUIDAD-CODEX-2026-10-28.md).
- **Producción y lanzamiento (octubre–noviembre):** [PRODUCTION-RELEASE.md](archivo/PRODUCTION-RELEASE.md), [PRODUCCION-CHECKLIST.md](archivo/PRODUCCION-CHECKLIST.md), [RUNBOOK-VENTANA-RELEASE.md](archivo/RUNBOOK-VENTANA-RELEASE.md), [GATES-AB-PRODUCCION-2026-10-29.md](archivo/GATES-AB-PRODUCCION-2026-10-29.md), [PLAN-SALIDA-A-PRUEBA.md](archivo/PLAN-SALIDA-A-PRUEBA.md) y [VERSION-2-ENTREGA-FINAL.md](archivo/VERSION-2-ENTREGA-FINAL.md).
- **Planes y pendientes ya cumplidos:** [PLAN-ARREGLOS-PRE-PASADA.md](archivo/PLAN-ARREGLOS-PRE-PASADA.md), [PLAN-ARREGLOS-POST-PASADA.md](archivo/PLAN-ARREGLOS-POST-PASADA.md), [PENDIENTES-DE-REVISION.md](archivo/PENDIENTES-DE-REVISION.md), [REDISENO-PENDIENTES.md](archivo/REDISENO-PENDIENTES.md), [PENDIENTES-2026-10-27.md](archivo/PENDIENTES-2026-10-27.md) y [v2turbo.md](archivo/v2turbo.md).
- **Auditoría de UX y de pantallas:** [auditorías de octubre](archivo/UX-AUDIT-2026-10-20.md) y las fases 1 a 4 de la [auditoría de pantallas](archivo/auditoria-pantallas/01-inventario.md) (el informe final sigue en [auditoria-pantallas/](auditoria-pantallas/05-informe-final.md)).
- **Consolidación documental:** [CONSOLIDACION-MATRIZ.md](archivo/CONSOLIDACION-MATRIZ.md), [CONSOLIDACION-DOCUMENTAL.md](archivo/CONSOLIDACION-DOCUMENTAL.md) y [su plan](archivo/2026-11-05-consolidacion-documental.md).
- **Notas y mediciones antiguas:** [IMPLEMENTATION-NOTES.md](archivo/IMPLEMENTATION-NOTES.md), [LATENCIA-EN-VIVO-BASELINE.md](archivo/LATENCIA-EN-VIVO-BASELINE.md) y [CARGA-Y-CONCURRENCIA-2026-10-26.md](archivo/CARGA-Y-CONCURRENCIA-2026-10-26.md).
- **Documentos fundidos el 08/12/2026:** [PLAN-CONTRASENAS-2026-11-03.md](archivo/PLAN-CONTRASENAS-2026-11-03.md) y [MODULOS-ROLES-Y-PERMISOS-2026-10-26.md](archivo/MODULOS-ROLES-Y-PERMISOS-2026-10-26.md) (su texto completo está como anexo de los documentos de `producto/`).
- **Evidencia de QA:** carpetas bajo [qa/](archivo/qa/).

## Convenciones

- Las fuentes vigentes evitan la fecha en el nombre; los artefactos fechados son registros.
- Se archiva con `git mv`, para conservar el historial, y se corrigen los enlaces en el mismo cambio.
- Un documento al que apunta código, un test, un script o `DESIGN.md` no se mueve sin cambiar esa referencia en el mismo cambio.
- Todo pendiente nuevo se agrega a [PENDIENTES.md](PENDIENTES.md) con su origen y fecha; lo terminado pasa a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).
