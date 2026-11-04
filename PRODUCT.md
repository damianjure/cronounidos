# Crono US

<!-- impeccable:product-schema 1 -->

Registro de producto para las skills de diseño. No reemplaza `AGENTS.md`, `docs/PRD.md`, `docs/DECISIONS.md` ni el estado de `docs/STATUS.md`.

## Platform

web

## Users

Administradores, planificadores, responsables de equipos e integrantes de Unidos para Servir. Coordinan personas y funciones para reuniones; asistentes públicos solo consultan la agenda publicada mínima.

## Product Purpose

Preparar y consultar cronogramas de reuniones, asignar equipos/personas, comprobar cobertura y confirmaciones, y acompañar la ejecución en vivo sin alterar inadvertidamente el programa publicado.

## Operating Context

PWA en español, escritorio y móvil. Organización por personas, equipos, funciones y reuniones; programas lineales con subactividades paralelas. Supabase y Vercel. Preview y Production comparten base: una migración compartida no equivale a promover la aplicación.

## Capabilities and Constraints

- Publicación separada del borrador; RLS y permisos por organización/equipo/acción. Nuevas cuentas requieren aprobación.
- Contactos opcionales separados de nombres y Auth. Administración/planificación consultan globalmente; responsables solo su equipo autorizado. La persona del directorio no implica cuenta ni correo enviado.
- Solicitud confirmada el 21/10: alta unificada con nombre, apellido, correo, teléfono, uno o varios equipos, varias funciones por equipo y acceso opcional a la aplicación. Aún no implementada.
- Editor solicitado: editar cronogramas y contenidos, sin administrar cuentas, permisos ni contactos. No existe todavía como perfil independiente seguro; no renombrar Planificador para simularlo.
- Gestión de accesos reservada a administración. Guardar persona y enviar una invitación son acciones distintas; nunca aprobar o vincular cuentas por una mera coincidencia de correo de contacto.
- WhatsApp y ProPresenter no se incluyen en esta pasada. No ampliar OAuth a Drive/Calendario por trabajar en la UI.

## Brand Commitments

Nombre vigente Crono US, contexto Unidos para Servir, interfaz y mensajes en español. Conservar identidad existente y alcance aprobado; no sustituirla por una app genérica.

## Evidence on Hand

PRD, decisiones, roadmap y estado en `docs/`. Preview de contactos de fuente `0bcb024`; capturas de auditoría sin datos de contacto en `docs/archivo/qa/skills-review-2026-10-21/`. Tests y límites documentados en cada checkpoint; no atribuir instalaciones físicas ni pilotos que siguen pendientes.

## Product Principles

- Consulta antes de edición; ver una reunión no debe obligar a abrir el editor.
- Menos saltos para completar una tarea, sin convertir simplificación visual en permisos más amplios.
- Equipos/funciones operativas y accesos de aplicación son conceptos independientes.
- Errores recuperables y estados de guardado verificables, sin éxitos ficticios.
- Lo privado no aparece en la agenda pública ni se guarda en cachés públicas.

## Accessibility & Inclusion

Etiquetas y foco visibles, operación por teclado y alternativas accesibles al arrastre, movimiento reducido. Mobile web sigue siendo plataforma web. No equiparar viewport emulado con pruebas en teléfonos físicos.
