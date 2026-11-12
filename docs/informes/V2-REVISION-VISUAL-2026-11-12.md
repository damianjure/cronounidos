# Revisión visual de V2 — 12/11/2026

**Límite:** sin Docker ni Supabase local activo (Docker apagado) no se pudo entrar con sesión. Solo se revisaron las pantallas públicas. Las pantallas con sesión (Inicio por rol, Mi área / Equipo, Disponibilidad, Ensayos, Invitaciones, Resumen de Programa, ventana de publicación, consola En vivo / relevo, «Agregar programa paralelo») **no se vieron en navegador**; quedan cubiertas solo por E2E, axe y pruebas previas.

## Revisado (navegador integrado, `next dev`)
| Pantalla | Vista | Resultado |
|---|---|---|
| `/ingresar` | 390 px claro | Sin desborde horizontal (scrollWidth = 390), fondo de token, jerarquía correcta. |
| `/ingresar` | escritorio oscuro | Tarjeta centrada, contraste correcto. |
| `/unirse` (enlace inválido) | escritorio oscuro | Mensaje «Enlace no válido» con acción a la agenda pública; correcto. |
| `/mas` sin sesión | escritorio oscuro | Redirige a la agenda pública (esqueleto de carga); correcto. |

## Diferencias corregidas
Ninguna: no se encontraron diferencias claras en lo revisado.

## Decisiones pendientes (solo listadas)
- Tarjeta oscura de énfasis (ver `v2-pending-items-by-stage`/paleta).
- Chips de fecha con contador.

## Pendiente de revisión con sesión
Levantar `supabase start` (requiere Docker) y repetir el recorrido de las pantallas con sesión en 390 px y escritorio, claro y oscuro.
