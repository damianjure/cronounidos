# Roadmap de continuidad — Unificación Códex

> **Contexto actual:** se conserva el plan del 28/10 como antecedente de alcance. La implementación se retomó posteriormente y la identidad vigente está en [DESIGN.md](../../DESIGN.md); para el avance y las pendientes actuales consultar [STATUS.md](../STATUS.md). No asumir que toda la propuesta fue implementada.

**28/10/2026 · Plan de referencia, no ejecución autorizada. Implementación postergada.**

[Continuidad](CONTINUIDAD-CODEX-2026-10-28.md) y [Unificación Códex](../UNIFICACION-CODEX.md) precisan el objetivo. El [roadmap del 27/10](../producto/ROADMAP-PILOTO-2026-10-27.md) se conserva como antecedente U1–U15; sus afirmaciones absolutas «sin código» y sus pendientes se deben contrastar con el código al retomar.

## Alcance que no se debe perder

| Bloque | Objetivo aprobado | Antecedentes |
|---|---|---|
| Acceso y navegación | Admin global; áreas Responsable/Colabora/Solo ve; menús y pantallas por rol; acceso de preparación por tarea | U1–U3, U13–U14; A01–A02, A25–A28, A30 |
| Preparación | Indicaciones por área, tareas por reunión/plantilla, varios asignados y una responsable, necesarias/opcionales, estados separados de cobertura e invalidaciones con avisos | U4, U9–U10 y A04, A10–A24, A35–A39 |
| Programa | Participantes, grupos, predefinidos y partes; matriz desde puesto vacío; publicado/borrador separados | U5–U6, U13, A03, A30, A64–A65 |
| Música y material | Biblioteca única, canciones/playlist/enlaces, publicación de repertorio independiente, Multimedia con consulta anticipada de canción/letra | U8–U10, U15; A12–A15, A34, A40 |
| Pedidos | Mínimo pendiente/respondido, sin chat/adjuntos/derivación/correo | U7, A05 |
| Vivo | Vistas por rol, único operador, Admin facultado, Ahora/Sigue y nota, plan vs real/desfase, escenario pastoral móvil | U11–U12; A29, A33, A52, A63, A65 |
| Compartir antes del piloto | PDF público/equipo, configuración y preset, solo publicado, generar por Admin/Producción, imprimir/descargar/compartir manualmente, enlace público seguro | A42–A49, A56–A58 |
| Confianza operativa | Cambios desde última visita, offline honesto, próxima participación, cruces con excepción motivada | A06–A09; reutilizar lo existente |
| Sistema visual | Azul PDF, fondo lateral unificado, oscuro aprobado, tareas B, detalle y escritorio | A50–A55, A58–A65; DESIGN.md |

No se agregan módulos ni integraciones por esta tabla. Nuevos acuerdos de tareas y PDF no deben desaparecer por no tener una U propia en el antecedente de 15 unidades.

## Orden técnico sugerido para una futura autorización

1. Verificar checkout, estado local/remoto y pruebas existentes; preservar datos y cambios ajenos.
2. Diseñar contratos de autorización y datos para tareas/áreas, publicación y consultas. Probar RLS, organización, acceso por tarea, responsables y Admin, sin aplicar a producción.
3. Construir recorridos verticales reutilizando lo existente: preparación por área y consulta/edición/publicación sin perder separación de versiones.
4. Integrar repertorio, materiales y pedidos conforme a visibilidad y versiones acordadas.
5. Aplicar el sistema visual a componentes semánticos y estados, con QA móvil/escritorio, claro/oscuro/sistema y accesibilidad.
6. Completar los contratos de vivo (reintentos, operador, instantes, ETA), sin convertir la consulta del calendario en una consola.
7. Completar exportación/configuración segura y compartir manual **antes del piloto**, con pruebas de no filtración y uso de publicado.
8. Verificar el alcance acordado con los criterios del proyecto; primera prueba con Admin, Producción y responsables. La secuencia exacta/unidades de commits se define al autorizar implementación; no publicar todo junto sin verificación.

Este orden es técnico y orientativo, no una decisión de reducir el alcance ni un nuevo permiso para programar.

## Condiciones antes de marcar implementado

- Pruebas por capa: lint, tipos, unitarias/integración, RLS, build, E2E y dispositivos/PWA cuando corresponda; reportar limitaciones.
- Migraciones reproducibles y pruebas de permisos/versiones; no tocar Supabase de otros proyectos.
- Ningún borrador o nota privada en acceso anónimo, caché pública ni exportación pública.
- No inventar publicación automática, confirmaciones, éxitos de guardado ni tiempo real ficticio.
- Diseño objetivo y fotos generadas no sustituyen captura real ni funcionamiento verificado.
- Actualizar STATUS y contrastar el diseño implementado para extraer el catálogo efectivo de Impeccable; no se generó ese catálogo en la fase documental.

## Pendiente documental fuera de la implementación

El pedido de imagen del flujo por roles se completó después del cierre con [dos láminas y fuente editable](../producto/diagramas/crono-roles-2026-10-28/README.md). Revisarlas si el propietario solicita ajustes. No se atribuye investigación externa no realizada ni se reanuda implementación.
