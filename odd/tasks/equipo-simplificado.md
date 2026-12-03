# Equipo (`/mi-area/equipo`) simplificado

Rama `feat/jerarquia-piloto` · sin migraciones ni cambios de permisos · tests: `npx vitest run` · riesgo: ítem 3 (componentes compartidos).

## Specs

- **S1** Arriba: «‹ Mi equipo», título y pestañas, sin párrafo (pasa a «Cómo funciona»). Equipos como pastillas.
- **S2** «Personas del equipo» es el primer bloque y termina en «Agregar persona», que abre una hoja con: «Ya tiene cuenta» (solo si hay candidatas y se puede gestionar), «Invitar por correo» (incluye «¿No está en la lista?»), «Enlace o QR».
- **S3** Nada vacío: solicitudes e invitaciones/enlaces solo si existen; historial solo si hay.
- **S4** «Gestión del equipo»: filas «Nombrar Responsable», «Pedir para otro equipo» (pide que alguien de ESTE equipo se sume a otro: no es agregar), «Gestión de Coordinación» (solo Admin, sin Responsable o ya activada), «Historial de facultades», «Crear un equipo». La propuesta pendiente de Responsable queda a la vista.
- **S5** Sin repetidos: sin selector «Acceso» cuando hay una sola opción; sin títulos duplicados dentro de las hojas.
- **S6** Textos según `DESIGN.md › Cómo compactar`.

## Tasks

- [x] T1 · S1–S6 · pruebas que fallan, pantalla y componentes (inline)
- [x] T2 · medir a 360 px claro/oscuro, probar los flujos, DESIGN y PENDIENTES

## Log

- L1 (03/12/2026): «O sea, revisaste el flujo, qué cosas se pueden simplificar, además de la regla de las letras. Fíjate que si no hay nada, cosas que se repitan o cosas que no hace falta poner. Hasta ahora me parece bien lo que hiciste. Y bueno, reparar esas cosas raras que están de agregar personas.»
- L2: RED 18 pruebas, luego verde (3452 sin base). A 360: Personas 3974 → 1137 px; contraste sin fallas claro/oscuro; agregar y quitar por la hoja y crear enlace probados en local (datos restaurados). Corregido: el «cancel» del QR movía la hoja. «Pedir para otro equipo» no es agregar: quedó en Gestión (cambio respecto del boceto). Integración y e2e no corridos. Sin commit.
- L3 (03/12/2026): «Cuando termines el commit, seguí con lo que falta. Eso de disponibilidad, invitar por correo y la integración y el E2 […] y hacer la verificación independiente.» Verificación: F1-F4, F6 y F8 corregidos con prueba; F5 descartado en la app (la hoja se cierra al redirigir, también con la misma URL); F7 (sin JavaScript) anotado. Disponibilidad unificada e invitación filtrada. 3460 pruebas sin base.
