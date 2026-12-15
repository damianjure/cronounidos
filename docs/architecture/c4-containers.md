---
title: Contenedores y módulos de Crono Unidos (C4 nivel 2)
owner: TBD
sources:
  - package.json
  - vercel.json
  - supabase/config.toml
  - supabase/migrations/**
  - src/app/**/page.tsx
  - src/app/**/route.ts
  - src/app/(interno)/layout.tsx
  - src/app/manifest.ts
  - src/lib/supabase/**
  - src/components/live/use-live-follow-refresh.ts
verified: 3317dd0
status: current
---

# Contenedores y módulos de Crono Unidos

El navegador ejecuta la PWA. Next.js sirve páginas y endpoints desde el mismo proyecto; Supabase reúne los servicios de datos. El envío de correo por feedback es un [endpoint interno de Next.js](../../src/app/api/internal/feedback-email/route.ts), no otro proyecto en este repositorio.

```mermaid
flowchart LR
    pwa["PWA en el navegador"]
    subgraph vercel["Proyecto de aplicación en Vercel"]
        next["Next.js App Router<br/>Páginas, acciones y handlers HTTP"]
    end
    subgraph supabase["Proyecto Supabase"]
        auth["Auth"]
        db[("PostgreSQL")]
        realtime["Realtime"]
    end
    pwa -->|"Abre páginas y envía acciones"| next
    next -->|"Consulta y actualiza datos o ejecuta RPC"| db
    next -->|"Valida y establece sesiones"| auth
    pwa -->|"Se suscribe a cambios de la reunión"| realtime
```

| Parte | Fuente |
| --- | --- |
| PWA | [Manifiesto](../../src/app/manifest.ts) con modo independiente; el [seguidor en vivo](../../src/components/live/use-live-follow-refresh.ts) usa el [cliente de navegador](../../src/lib/supabase/browser.ts) y vuelve a pedir la página al recibir cambios. |
| Aplicación | [Comando de build](../../package.json), [configuración de Vercel](../../vercel.json) y [cliente Supabase de servidor](../../src/lib/supabase/server.ts). Para arrancar en local, ver el [README del repositorio](../../README.md). |
| Datos | [Configuración local de Supabase](../../supabase/config.toml) y [migraciones](../../supabase/migrations). Ver [esquema](../DATABASE.md) y [roles y accesos](../ROLES-V2.md) para los detalles. |

## Dónde empieza cada módulo

Son puntos de entrada, no un inventario de todas las URLs ni una matriz de permisos.

| Capacidad | Código | Documentación existente |
| --- | --- | --- |
| Reuniones, operación en vivo y cierre | [Cronograma](../../src/app/%28interno%29/cronograma), [agenda pública](../../src/app/reuniones/[id]/page.tsx) | [Arquitectura](../ARCHITECTURE.md), [modo en vivo](../MODO-EN-VIVO-V2.md) |
| Personas, equipos, disponibilidad y cobertura | [Personas](../../src/app/%28interno%29/personas), [Mi área](../../src/app/%28interno%29/mi-area), [Disponibilidad](../../src/app/%28interno%29/disponibilidad), [Cobertura](../../src/app/%28interno%29/cobertura) | [Contactos](../CONTACTOS-DIRECTORIO.md), [equipos](../DIRECTORIO-EQUIPOS.md) |
| Canciones, repertorio y materiales | [Canciones](../../src/app/%28interno%29/canciones), [Repertorio](../../src/app/%28interno%29/repertorio), [Recursos](../../src/app/%28interno%29/recursos), [Material](../../src/app/%28interno%29/material) | [Recursos y canciones](../RECURSOS-Y-CANCIONES.md) |
| Servicio, coordinación y comunicaciones | [Mi servicio](../../src/app/%28interno%29/mi-servicio), [Calendario](../../src/app/%28interno%29/calendario), [Pedidos](../../src/app/%28interno%29/pedidos), [Avisos](../../src/app/%28interno%29/avisos), [Respuestas](../../src/app/%28interno%29/respuestas) | [Flujos por rol](../flujos/README.md) |
| Administración y feedback | [Administración](../../src/app/%28interno%29/administracion), [Feedback](../../src/app/%28interno%29/feedback) | [Roles y accesos](../ROLES-V2.md), [correo](../EMAIL.md) |

La [lista de Cronograma](../../src/app/%28interno%29/cronograma/page.tsx) y el [editor de una reunión](../../src/app/%28interno%29/cronograma/[id]/page.tsx) tienen entradas separadas. En vivo también distingue el [seguimiento desde Cronograma](../../src/app/%28interno%29/cronograma/[id]/en-vivo/page.tsx) de la [consola de operación](../../src/app/%28interno%29/en-vivo/[id]/page.tsx).

Para Música y Multimedia, ver [historial y deshacer](../DATABASE.md#historial-y-deshacer-en-música-y-multimedia): las funciones existen en la base; la interfaz para deshacer sigue pendiente.

Volver al [contexto del sistema](c4-context.md). Para despliegue y recuperación, consultar el [runbook vigente](../RUNBOOK-V2.md) y [STATUS](../STATUS.md).
