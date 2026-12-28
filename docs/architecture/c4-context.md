---
title: Contexto de Crono Unidos (C4 nivel 1)
owner: TBD
sources:
  - src/app/manifest.ts
  - src/app/(interno)/layout.tsx
  - src/app/reuniones/[id]/page.tsx
  - src/app/api/calendario/feed/[token]/route.ts
  - src/app/api/pantalla/reunion/route.ts
  - src/app/auth/callback/route.ts
  - src/app/api/internal/feedback-email/route.ts
verified: 3317dd0
status: current
---

# Contexto de Crono Unidos

Crono Unidos reúne la coordinación de reuniones y equipos en una PWA. El [área interna](../../src/app/%28interno%29/layout.tsx) exige acceso; la [agenda pública](../../src/app/reuniones/[id]/page.tsx) consulta las funciones `public_agenda` y `public_now` con un cliente público.

```mermaid
flowchart LR
    equipo(["Equipo de la iglesia"])
    visitante(["Visitante"])
    crono["Crono Unidos"]
    calendario["Calendario externo"]
    prodeck["ProDeck (cabina)"]
    google["Google"]
    correo["Proveedor de correo"]
    equipo -->|"Organiza reuniones y consulta su servicio"| crono
    visitante -->|"Consulta la agenda pública"| crono
    calendario -->|"Lee una suscripción iCalendar"| crono
    prodeck -->|"Consulta la reunión publicada y el vivo"| crono
    crono -->|"Completa el ingreso con Google vía Supabase Auth"| google
    crono -->|"Envía solicitudes de feedback si hay correo configurado"| correo
```

| Integración | Entrada en el código |
| --- | --- |
| Calendario externo | El [feed iCalendar](../../src/app/api/calendario/feed/[token]/route.ts) usa un token de suscripción, no la sesión del navegador. |
| ProDeck | La [lectura para la pantalla externa](../../src/app/api/pantalla/reunion/route.ts) usa una clave por iglesia en el encabezado, no la sesión del navegador. Es de solo lectura. |
| Google | El [callback de autenticación](../../src/app/auth/callback/route.ts) canjea el código por una sesión. La configuración se explica en [Ingreso con Google](../GOOGLE-AUTH.md). |
| Correo | El [endpoint interno de feedback](../../src/app/api/internal/feedback-email/route.ts) requiere autorización propia y configuración de correo. Ver [Correo](../EMAIL.md). |

Siguiente: [contenedores y módulos](c4-containers.md). Para el estado del entorno publicado, ver [STATUS](../STATUS.md); el diagrama describe el código, no certifica la configuración remota.
