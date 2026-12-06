# T7 · Pasada final (06/12/2026)

## Anchos 768 y 1280, claro y oscuro (`auditar-diseno --abrir-pliegues`, base `main` contra rama)
Personas, Cierre, En vivo y Recursos › Canciones, 16 combinaciones. Sin diferencias entre anchos ni temas.
- Corregido (era mío): enlace «‹ Cronograma» de Cierre medía 32 px (regla `main > a:first-child` pisaba al chip) → 44 px; Participantes plegado dejaba tarjeta dentro de tarjeta → `fold-block`.
- No cambiado: Requerido ámbar + Crítico rojo en Cierre. DESIGN.md (línea 413) los define como un solo acento; el detector los cuenta como dos familias. Queda como diferencia conocida del detector.
- Personas: `acento-familias`, `elegir-select` y `vacio-suelto` solo aparecen «con pliegues abiertos»: son los mismos elementos que la base ya tenía a la vista (rojo + ámbar, 30 opciones, «Todavía no hay participantes»); cambia dónde los agrupa el detector, no el contenido.
- Huecos (`medir-aire`, 360 px, claro y oscuro): Cierre «panel → stack: 0» y En vivo «12» ya estaban en la base; no se tocaron.

## Residuos en la base local
Escrituras de las últimas 20 h fuera de lo que restaura `snap/`: `assignment_events` (80 filas: 63 son la carga inicial a las 17:00; el resto son de las pasadas de prueba, historial sin efecto), `area_roles`/`special_roles`/`pastor_access`/`message_preachers`/`account_status_events` (altas de los 12 roles de prueba).
Único estado alterado: «Ensayo de mañana» había quedado `confirmed` por una prueba de T2; se devolvió a `pending` y se borró su evento de cambio. No quedan otras asignaciones fuera del Domingo alteradas por las pruebas.

## e2e autenticado local (flows, live-control, availability)
Primera corrida: 22 pasan, 4 fallan, todos en `flows.spec.ts` (escritorio y móvil). Causas, una por una:
1. «confirmaciones: lote por persona…»: el aviso de conflicto de la pestaña vieja ahora lo dice Personas arriba («La reunión cambió…»). Spec actualizado; pasa en escritorio y móvil.
2. «Sprint 3…»: Solapamientos y los equipos vienen plegados (T4a): el spec los abre; la redirección de `/confirmaciones` termina en `/respuestas?meeting=…&tab=confirmar` (regex ajustado).
3. **Hallazgo real, sin resolver:** la persona con solo permisos sueltos del equipo (asignar, ver personas, confirmar) y sin lectura de la reunión veía `/puestos` en la base; Personas le responde «No encontramos esta reunión» porque lee la fila de `meetings`, que solo ve quien tiene `plan` o `read_agenda` (política `read_rows`). Con Puestos redirigida a Personas, esa persona pierde la pantalla.
