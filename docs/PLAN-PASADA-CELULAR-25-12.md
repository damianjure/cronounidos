# Plan: pasada corta en el celular (25/12/2026)

Recorre en el Samsung real los 29 puntos de [PENDIENTES › Por probar › En el Android](PENDIENTES.md) y lo publicado el 24 y el 25/12/2026. No es la revisión completa: esa sigue siendo [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md) (12 a 15 horas, toda la app con todos los roles).

**Estado: sin correr.** Falta conectar el teléfono.

## 1. Cómo se prueba

Igual que en [PLAN-REVISION-FINAL › 1](PLAN-REVISION-FINAL.md#1-cómo-se-prueba): teléfono por `adb` y Chrome DevTools, las otras personas en la Mac con Playwright, Supabase local con `scripts/fixtures/pasada-android.mjs`, build de producción local en `http://127.0.0.1:3000/crono`. Producción no se toca.

Durante la pasada no se arregla nada: cada punto termina en «funciona», «falla» (con captura y gravedad) o «no se pudo probar» (con el motivo).

## 2. Bloques

| # | Bloque | Qué cubre | Tiempo |
| --- | --- | --- | --- |
| P0 | Montaje | Anotar el commit de `main`, base limpia, datos, build, conexión, limpiar los datos del sitio en el teléfono. Una cuenta de cada rol entra antes de seguir | 60 min |
| P1 | Cuentas y acceso | QR y enlace de invitación hasta aceptar la oferta en Inicio; enlace para una persona del directorio (25/12/2026): confirmar el nombre, enlace usado y enlace vencido; «Revisá tu correo» y el reenvío a los 60 s; cuenta suspendida y «Pedir que revisen mi caso»; al salir se borran los datos sin conexión; instalar como app | 45 min |
| P2 | Reunión y editor | Desborde horizontal en el editor y en la ficha de actividad; campo rápido con el teclado abierto; barra de Puestos; error de validación de «Nueva reunión»; acordeón del bloque frente al arrastre de filas; alta del ensayo y pregunta por su fecha nueva; responsables y canciones en el detalle de una actividad; primer puesto de un equipo; recorrido R2 a R9; «Reintentar» al publicar (24/12/2026) | 60 min |
| P3 | Música | «Agregar canciones», equipo del día y voces con varios guardados seguidos y «Atrás»; hoja de la canción con el teclado abierto; ficha de canción en claro y oscuro; Recursos, Música y Material; «Alabanza» armada desde Música | 40 min |
| P4 | Equipo y Mi área | Mi área; Formaciones y «Equipo listo»; «Agregar persona»; «Me encargo» y «Terminar»; asignar desde Cobertura; retirar una propuesta de Responsable ya aceptada (25/12/2026) | 40 min |
| P5 | En vivo y Cierre | Iniciar y avanzar; ceder el control y suplente; control sin red; Cierre; PDF y WhatsApp | 50 min |
| P6 | Propio del teléfono | Gesto «Atrás» con hojas abiertas (incluida Mi cuenta); avisos sin globo nativo; censo de modales, toasts y `?error=`; esqueletos y fundidos; sin conexión; barra inferior con letra grande al 200 % | 40 min |
| P7 | Informe | Resultado de cada uno de los 29 puntos, hallazgos por gravedad con captura y pase a `PENDIENTES.md`. Cierre: devolver Auth local y `cron.job` a como estaban y apagar la base local | 30 min |

## 3. Tiempo y costo

- **Total estimado:** 6 horas de trabajo, entre 6 y 8 con imprevistos.
- **Tokens:** estimación gruesa, de 1 a 2 millones, la mayoría en caché.
- **Tiempo del propietario:** conectar el teléfono antes de arrancar y los tres puntos de la sección 5.

## 4. Control

- Antes de P1: los datos cargaron sin errores y una cuenta de cada rol entra en el teléfono.
- El primer caso de cada bloque se mira entero antes de seguir.
- Toda corrida larga pasa por el vigía; una traba cuenta como falla.
- Ante un error del entorno: se corta, se busca la causa una vez y se avisa. No se reintenta a ciegas.
- Al cerrar cada bloque: una línea con lo probado, lo que falló y lo que no se pudo probar.

## 5. Lo que necesita una mano

1. Escanear el QR con la cámara del teléfono (el enlace sí se abre solo).
2. Probar el arrastre de filas con el pulgar.
3. Aceptar el cartel de «Instalar app» si el teléfono lo pide.

Si no hay nadie, esos tres quedan como «no se pudo probar».

## 6. Fuera de alcance

iPhone y Safari (3 puntos), TalkBack y lector de pantalla (6), producción y cuentas reales (16), paneles de Supabase, Brevo y Google (3), y el escritorio más allá de las sesiones de la Mac.
