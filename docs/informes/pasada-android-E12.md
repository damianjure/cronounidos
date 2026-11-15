# Pasada en Android — E12 «Safari» (14/11/2026)

Acordado: Safari por el simulador de iPhone de Xcode (iPhone 18 Pro, iOS 27.2), no por iPad. El simulador llega a la Mac por `localhost` sin túneles.

## Qué se hizo
- Se arrancó el simulador y se abrió Safari en `http://localhost:3150/crono/`.
- Agenda pública y pantalla de ingreso vistas en WebKit; se intentó iniciar sesión como Responsable de Programa.

## Resultados
- **Agenda pública en Safari iOS:** carga y se ve igual que en Chrome (tarjeta «Próxima reunión», «Después», botón «Ver horario completo»), sin desborde ni texto cortado. Captura: `E12-safari-agenda.png`.
- **Ingreso en Safari iOS:** el formulario se ve bien; el foco del campo tiene aro verde visible; la casilla «Mostrar contraseña» responde y se marca bien; Safari ofrece «Contraseñas» y «Pegar/Autorrelleno».
- **Barra de Safari:** no tapa contenido; los botones de la app no quedan bajo la barra.

## Con sesión (el dueño inició sesión a mano como Responsable de Programa)
- **Inicio:** se ve completo (campana con 10 avisos, «Próxima reunión», barra inferior), sin desborde.
- **Editor del cronograma (WebKit):** la tarjeta de cada actividad, la barra «Guardar ahora / Publicar» y las pestañas Actividades/Puestos/En vivo se ven bien. **Mover actividades con el dedo funciona en Safari iOS:** arrastré «Alabanza E4» desde el asa por debajo de «Segunda parte» y se reordenó y guardó solo («Guardando…»). El arrastre táctil que falla en Chrome Android (pendiente del 14/11) acá anda.
- **Vivo:** «Lista para iniciar», suplente, primera actividad e «Iniciar reunión» se ven bien. Fallo menor: el reloj del encabezado parte en dos líneas y queda un «·» suelto («13:30:33 · Fin estimado 10:20 ·»); además, «Fin estimado 10:20» con la hora 13:30 en una reunión futura.
- **Canciones:** buscador, filtros y tarjetas se ven bien.
- **Datos tocados:** la prueba de arrastre dejó «E4 Domingo nuevo» (borrador) con la sección antes de «Alabanza E4»; es dato de prueba.

## No probado (límite de la herramienta o del entorno)
- Instalar en la pantalla de inicio y modo sin red en Safari: requieren `https` en red local (service worker).
- Ancho de tableta (iPad): fuera del alcance acordado.
- Teclado del simulador desde la herramienta: inestable (el «@» sale como comillas); el ingreso lo hizo el dueño.

## Cambio hecho para poder probar
- A la cuenta de prueba local `rprog@pasada.invalid` se le puso una clave alfanumérica simple (solo local; actualizada en `pasada-creds.json`) para escribirla desde el simulador.

## Arreglos / pendientes
1. Partir el reloj del vivo sin dejar un «·» suelto.
2. Decidir si el modo sin red/instalación en iOS se prueba con `https` local o en producción.

## Datos a limpiar
- Apagar el simulador (`xcrun simctl shutdown 62EC6B58-3D9E-4C78-B1E2-7B70A593A891`) al terminar.
