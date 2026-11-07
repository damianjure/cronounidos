# Slice 5 — En vivo, puestos, participantes y equipo

## Alcance construido

- `5c5ed28`: Participantes con guardia de gestión previa a datos, pestaña propia y título separado; nombre del equipo; ayudas plegables.
- `f3755c3`: el vivo no anuncia demora antes del inicio y conserva el horario previsto.
- `00c5401`: un veredicto de ritmo, tiempos reales legibles, cierre real y feedback programado desde +10 min; control separado y cesión desplegable.
- `6ec2f96`: Asignar/Reemplazar visible, Ajustar/Historial en hojas accesibles; formas de prioridad distintas de confirmaciones. Mantiene versión, respuesta/asignación esperadas y aceptación obligatoria.
- `92e077e`: excepción de disponibilidad plegada; se abre al regresar con error de disponibilidad.
- Seguimiento visual: C-09/FB-H-08 reproducido en producción. El control de Field es hermano del label, no descendiente de `.field`: por eso tenía borde 0 y fondo transparente. Se amplía el estilo común a controles hermanos, sin incluir checkbox/radio/hidden.
- C-03: pantalla activa representada mediante icono con nombre accesible; la señal Realtime no se maquilla.

## Verificación real — 04/11/2026

- `npx eslint src tests scripts`: 0 errores.
- `npx tsc --noEmit`: 0 errores.
- `npm run format:check`: pasa.
- `npx vitest run --exclude 'tests/integration/**' --maxWorkers=3`: **1524 / 193 archivos**.
- `npx vitest run tests/integration --maxWorkers=2`: **677 / 62 archivos**.
- Build de producción con backend local descartable: pasa (`.next-ux-slice5-complete`). No se ejecutaron migraciones remotas ni cambios RLS.
- Regresión del borde: RED **1 falla / 2 pasan** antes del cambio; después los tests de Field, CSS y tokens pasan. Los tests de hojas también comprueban que los campos de concurrencia siguen presentes en el formulario del servidor.

### Navegador integrado, cuentas ficticias

- Admin: pestaña actual Participantes; asignar persona en puesto → pendiente; historial conserva la persona; Escape cierra la hoja y restaura foco al disparador. Tarjetas de puestos: **164 px** en la muestra de 390 px, sin desborde de documento.
- Admin → Programa: iniciar en dos pasos, ceder control, comprobar que Admin deja de avanzar, entrar realmente como Programa tras logout y avanzar; vista escenario y cierre con casilla obligatoria.
- Cierre: **2 de 3 actividades ejecutadas**; tercera sin ejecutar; cierre real **20:46**, feedback desde **20:56**. Esto verifica la presentación, no el despacho de correos.
- Programa tiene En vivo en la barra del día de reunión. No se reprodujo FB-C-04: código, tests y recorrido coinciden; no se cambió la regla para otros días.
- Responsable: Participantes responde 404; su equipo Media abre con título correcto. Reunión publicada sin bloques Media muestra vacío legítimo, no 404. Antes de iniciar: Solo ver, hora **19:00**, sin demora en ejecución ni acciones de operación.
- Temas oscuro y claro observados; escritorio 1280 px y móvil 390 px. Borde reparado de Motivo: **1 px**, superficie de token y altura ≥44 px, comprobados en tema claro móvil/escritorio. La vista final del vivo tiene ancho 390 px, sin desborde y señal en una línea con icono accesible de pantalla activa.
- FB-C-05 no se reprodujo: En línea se mantuvo tras inicio, avance, cesión y cierre; logs de estas sesiones registraron recuperación inicial y no fallback. No demuestra continuidad en todos los dispositivos/redes; no se alteró la lógica del canal por inferencia.

## Límites y limpieza

- Sin simulador iPhone 17e ni dispositivo físico: bloqueo de acceso anterior; el propietario eligió navegador. No se certifica toda la suite E2E CLI (fallos de arranque del browser ya documentados).
- No se probó operación simultánea desde dos contextos aislados, envío de email/feedback ni lector de pantalla. La excepción de disponibilidad con error está cubierta por tests de render, no por un rechazo real nuevo.
- El primer intento de Colima falló por `boot session ID: operation not permitted`. El usuario lo inició manualmente; no se cambió configuración ni permisos. Solo se arrancaron seis contenedores descartables de Crono, sin Studio/Bartolo/Crono Studio.
- Se borraron exclusivamente las dos reuniones creadas en esta pasada y dependencias, en transacción local. Validación posterior: **0 reuniones propias restantes y 0 huérfanos de todas las FK de public/private**. Cuentas ficticias existentes conservadas; logout real al terminar.
- Servidores propios y seis contenedores devueltos a detenido; volúmenes conservados. Colima, iniciado por el usuario, no se apaga ni se reinician otros proyectos.

## Rollback

Cada commit es una unidad reversible. El seguimiento de borde solo extiende los selectores de controles de Field y sus tests; el icono solo cambia la presentación de wake lock. No modifican autorización, datos ni cálculo de los cronómetros.
