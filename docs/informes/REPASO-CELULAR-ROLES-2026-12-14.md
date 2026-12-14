# Repaso en celular con todos los roles — 14/12/2026

Samsung real, app local con datos ficticios, rama `claude/sad-morse-986200`. Plan: [PLAN-REPASO-CELULAR-ROLES](../PLAN-REPASO-CELULAR-ROLES.md). Las capturas no se versionan.

## Qué se recorrió

| Rol | Recorrido | Resultado |
| --- | --- | --- |
| Integrante | confirmar, «No puedo», pedir cambio, días, avisos | bien |
| Responsable | ver lo que falta, asignar, aprobar un cambio, marcar listo | bien, con dos frenos arreglados |
| Integrante de Coordinación | borrador y revisión | bien |
| Coordinación | crear, copiar a un día ocupado, publicar, cambiar la fecha, cancelar | bien |
| Admin | cargar varias, invitar, aprobar, equipos, reportes | bien, con un freno arreglado |
| Pastor | Inicio, Reuniones, Más; sin acceso a Personas, Historial ni Crear | bien |
| En vivo | iniciar, avanzar, mensaje, ceder y retomar el control, sin red, cerrar | bien, con dos frenos arreglados |
| Persona nueva | correo de invitación, clave, perfil, primer Inicio | bien |
| Pendiente, suspendida, eliminada, sin sesión | cada una ve su pantalla y nada más | bien |

Correos probados contra un buzón local: asignación, alguien se bajó, cambio de fecha y cancelación, uno por persona. Además: modo oscuro, letra al 130 %, volver atrás y abrir sin red. Sin desborde horizontal.

**No se probó:** el correo «te sacaron» en el celular (tiene pruebas automáticas), repetir todas las semanas, instalar la app, y un correo real.

## Arreglado en esta rama

1. Una cuenta aprobada como Integrante de un equipo quedaba fuera de su lista y nadie la podía asignar (`20270206100200`).
2. «Equipo» no mostraba quién dijo «No puedo» en una parte del programa, y ofrecía «Marcar equipo listo».
3. «Equipo listo» no contaba en «Equipos listos N de M» de Inicio. El bloque de tareas pasa a llamarse «Preparación».
4. En vivo, quien opera sin estar confirmado veía «Iniciar reunión» y recién al tocar se le negaba.
5. El mensaje en vivo seguía arriba de todas las pantallas con la reunión ya cerrada.
6. Textos y detalles: «Ahora pedí acceso» cuando ya estaba pedido, «La cuenta seguirá pendiente» al invitar, «1 integrantes», «Solo ver» encimado con la hora, «Equipo listo» pegado a las tarjetas.

## Queda pendiente

El detalle está en [PENDIENTES](../PENDIENTES.md), «Repaso en celular con todos los roles».
