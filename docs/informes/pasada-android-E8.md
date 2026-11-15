# Pasada en Android — E8 «Después de la reunión» (14/11/2026)

Teléfono: Samsung SM-S911B, Chrome, build de producción local. Administración en el teléfono; segunda persona (Integrante de Música y Responsable de Sonido) en el Mac con emulación móvil, solo para el control de acceso. Solo se anotó; no se arregló nada.

## Qué se hizo
- Feedback (propio y de administración), observación, resumen, reportes (con rango de fechas), historial (107 acciones, 5 páginas, filtros), diagnóstico (con grupos abiertos), configuración (tema oscuro, «Instalar app», recordatorios, estado del sistema).
- Control de acceso: un Integrante y un Responsable abren las rutas de administración.
- Desbordamiento horizontal: ninguno en las pantallas visitadas. Carga de cada una: ~2,2 s.

## Resultados
- Feedback: vacío claro («Todavía no tenés solicitudes de feedback»); en administración avisa que se abre «a partir de diez minutos después del cierre». No se pudo probar el envío (la reunión cerró hace menos de 10 min en este entorno).
- Observación: reunión cerrada → «La reunión ya está cerrada o cancelada». Correcto.
- Resumen: «Reunión terminada. Cerró Laura Méndez». Reportes con rango 1–30/11: cobertura 42 % (5 de 12 puestos), 46 asignaciones, 2 «No disponible»; puntualidad: 3 de 9 actividades a tiempo, empezó −21 h 14 min, duró 12 de 137 min.
- Historial: filtros por tipo y fechas funcionan.
- Diagnóstico: 12 fallas agrupadas en una («Tiempo real recuperado», Android) = el corte de cable de E7; métricas del vivo coherentes.
- Acceso: Integrante y Responsable reciben «No encontramos esta página» en `/administracion/*` y `/feedback/admin`. Correcto (no filtra existencia con un 403, pero responde HTTP 200 en vez de 404).
- Alta de persona en tema oscuro: la casilla marcada de equipo se distingue (ítem 1).

## Fricciones por pantalla
1. Historial: muestra códigos internos («En vivo: control_handover», «control_handover_offer», «next») en vez de frases.
2. Diagnóstico: sigue con «p95», «ms», «Dispositivos» y sin gravedad ni qué hacer; «Tiempo real recuperado» sin explicar que fue un corte de red.
3. Reportes: el desfase «−21 h 14 min» y «−125 min» se leen raros; vienen de ensayar el vivo en otro horario (relacionado con E7).
4. Configuración: «Instalar app» aparece a todas las personas, haya o no instalador (ítem 60, sigue igual); el enlace «Abrir» del estado del sistema solo lo ve administración (corregido).
5. Accesos denegados responden 200 con página «No encontramos esta página» (mensaje correcto, código HTTP no).
6. Feedback de administración: sin forma de adelantar la apertura para probar.

## Arreglos numerados
1. Traducir los códigos del historial del vivo a frases.
2. Diagnóstico: reemplazar jerga por lenguaje llano y dar gravedad/acción.
3. Ocultar «Instalar app» cuando el navegador no puede instalar, o explicar por qué.
4. Responder 404 real en rutas denegadas.
5. (Revisar) cómo se calcula el desfase al cerrar una reunión ensayada fuera de fecha.

## No probado
- Enviar feedback y verlo en administración (requiere esperar 10 min tras cerrar).
- Guardar la hora de recordatorios y verificar el aviso.
- Botón «Continuar con instalación» (E9, con cable).

## Datos a limpiar
- El teléfono quedó con tema oscuro guardado en Chrome (volver a «Seguir sistema»).
- Capturas E8-* y dbg*.png en `docs/informes/pasada-android/`.
