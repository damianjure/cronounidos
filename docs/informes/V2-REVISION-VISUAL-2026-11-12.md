# Revisión visual de V2 — 12/11/2026

## Método y límites
- Primera pasada (sin sesión): solo pantallas públicas (`/ingresar`, `/unirse` con enlace inválido, `/mas` sin sesión). No hubo diferencias, pero esas pantallas no están en los wireframes: **no cuenta como comparación**.
- Segunda pasada (con sesión): Supabase **local** (Colima + `supabase start`, todas las migraciones) con cuatro usuarios ficticios (`@demo.invalid`: Admin, Responsable, Integrante, Pastor) y una reunión de prueba, app en `127.0.0.1:3140`. Producción no se usó.
- Navegador integrado, 390 px oscuro y escritorio claro. Las capturas se vieron en el navegador; no se guardaron como archivos.

## Visto con sesión
| Pantalla | Rol | Resultado |
|---|---|---|
| Inicio | Admin, Pastor | Carga sin errores; el Pastor ve «Tu cuenta está lista · Rol: Pastor». |
| Mi área | Admin | Carga; vacía por falta de reuniones. |
| Ensayos | Admin, Pastor | Vacío correcto. |
| Personas y accesos | Admin | Lista cuentas con su nivel. |
| Cronograma / Editor | Admin | Crear borrador y abrir el editor funcionan. |
| Resumen de la reunión | Admin | Cabecera, Necesitan atención, Programa, Puestos y Tareas, como en el plan. |
| Administración | Pastor | 404 unificado, como indica el runbook. |

## Corregido
- «Agregar programa paralelo»: los campos Nombre y Hora no tenían borde ni fondo y las etiquetas se pegaban («Hora10:00»). Se aplicó `.field` (PR #169).

## Para decidir (solo listado)
- Tarjeta oscura de énfasis (`--emphasis-bg/--emphasis-fg`, aprobado y sin aplicar).
- Chips de fecha con contador.
- El panel «Programas paralelos» va antes del título de la reunión (`h2` antes del `h1`): ¿es deliberado?
- En escritorio el menú lateral marca dos ítems a la vez («Cronograma» y «Próximas»).

## No verificado
Comparación detallada con las láminas (`docs/wireframes/v2-etapa-1/`); Disponibilidad (3A/3B), Ensayos con datos, Invitaciones y `/unirse` con enlace válido, ventana de publicación, consola En vivo / relevo, Resumen de Programa con datos, Integrante y Responsable, oscuro en escritorio y claro en móvil.
