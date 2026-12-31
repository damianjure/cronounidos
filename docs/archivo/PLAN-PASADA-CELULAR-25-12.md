# Plan: pasada corta en el celular (25/12/2026)

Recorre en el Samsung real los 29 puntos de [PENDIENTES › Por probar › En el Android](../PENDIENTES.md) y lo publicado el 24 y el 25/12/2026. No es la revisión completa: esa sigue siendo [PLAN-REVISION-FINAL.md](../PLAN-REVISION-FINAL.md) (12 a 15 horas, toda la app con todos los roles).

**Estado: corrida entera el 25/12/2026** en un Samsung S23, con la versión `ec85cc2`. El resultado está en la [sección 7](#7-resultado). No se arregló nada durante la pasada.

## 1. Cómo se prueba

Igual que en [PLAN-REVISION-FINAL › 1](../PLAN-REVISION-FINAL.md#1-cómo-se-prueba): teléfono por `adb` y Chrome DevTools, las otras personas en la Mac con Playwright, Supabase local con `scripts/fixtures/pasada-android.mjs`, build de producción local en `http://127.0.0.1:3000/crono`. Producción no se toca.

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

## 7. Resultado

De los 29 puntos: **16 funcionan, 9 fallan, 3 quedaron en parte y 1 no se pudo probar.** «Falla» quiere decir que al menos una cosa del punto salió mal; la nota dice cuál. Las fallas y su causa en el código están en [PENDIENTES › Pasada en el celular](../PENDIENTES.md).

| # | Punto | Resultado | Qué se vio |
| --- | --- | --- | --- |
| 1 | Agregar canciones, equipo del día, voces y «Agregar persona» | falla | Los guardados seguidos quedan y «Atrás» cierra primero el teclado y después la hoja. En Setlist el teclado se cierra tras cada canción. El correo real sigue en «cuenta real» |
| 2 | Lo del 22/12/2026: detalle de actividad, fecha nueva de un ensayo, equipos invitados | funciona | La pregunta por la fecha sale en Inicio y Bandeja. «Equipos invitados» ofrece el equipo propio (baja) |
| 3 | A7: barra de Puestos, error de «Nueva reunión», mensaje + predicador | falla | Puestos bien; el error es el globo de Chrome; «mensaje + predicador» sin probar |
| 4 | Actividad abierta frente al arrastre de filas | funciona | Reordenó y quedó tras recargar, con arrastre por cable. Falta el pulgar |
| 5 | «Atrás» con hojas de Mi cuenta y del integrante | funciona | Cierra las cinco hojas de Mi cuenta. En Equipo, el integrante no abre hojas propias |
| 6 | Censo de modales, avisos y `?error=` | funciona | Los avisos vistos no tapan la barra. Un error queda detrás del pie fijo (media) |
| 7 | Cuenta suspendida, «Pedir que revisen mi caso» | funciona | El segundo toque dice «Ya avisamos a Admin hoy» |
| 8 | Datos sin conexión y cierres de sesión | funciona | Suspendida, eliminada y cambio de usuario: no quedan datos personales |
| 9 | Desborde horizontal en el editor y la ficha | funciona | Sin desborde, también con títulos largos |
| 10 | Ficha de canción: acordes y tono | falla | Transposición y modo oscuro bien; las secciones no se separan. Escritorio sin mirar |
| 11 | E17, ofertas y nombramientos en el teléfono | funciona | Unirse por enlace, proponer, aceptar, retirar y quitar un Responsable |
| 12 | Campo rápido del editor con el teclado | falla | No lo tapa ninguna barra, pero el teclado se cierra tras cada alta |
| 13 | En vivo, Fase 4 | funciona | Las otras pantallas cambian en 0,3 a 0,4 s |
| 14 | Alta del ensayo e invitaciones | funciona | Aceptar desde el equipo invitado, sin probar |
| 15 | Hoja de la canción con el teclado | falla | «Guardar nota» borra tono y voz sin guardar |
| 16 | Mi área en el celular real | funciona | Sin cortes a la vista |
| 17 | Primer puesto, calendario de escritorio, permisos de Música y Multimedia | en parte | Primer puesto y permisos bien; el calendario de escritorio no aplica en el teléfono |
| 18 | Que la app se pueda instalar | funciona | Chrome del teléfono no informa ningún impedimento. Falta aceptar el cartel |
| 19 | QR de punta a punta | en parte | El código abre la invitación correcta en el teléfono; por enlace se llegó hasta el rol puesto. Falta la cámara |
| 20 | Recorrido R2 a R9 | falla | Todo bien salvo «Equipo listo» |
| 21 | Relevamiento de UI (capturas) | en parte | Hay capturas de lo recorrido, no de toda la app |
| 22 | «Revisá tu correo», reenvío a los 60 s y `/recuperar` | funciona | Llegó el segundo correo y `/recuperar` con sesión lleva a Inicio |
| 23 | Sin globo nativo | falla | El globo sale en casi todos los formularios y a veces queda tapado |
| 24 | Altas, invitaciones, cesión y sin conexión | falla | Todo bien salvo la copia sin conexión, que muestra otras canciones |
| 25 | «Me encargo», «Terminar», PDF, WhatsApp, Cobertura, «Ver las 13» | funciona | No se envió ningún mensaje |
| 26 | Cierre en el celular real | funciona | La nota se guardó con el teclado real y sigue tras recargar |
| 27 | Formaciones, «Equipo listo», Recursos, Música y «Alabanza» | falla | «Equipo listo» acepta una tarea necesaria sin hacer; el resto bien |
| 28 | Control del vivo sin red | funciona | Avisa, no deja avanzar, la suplente toma a los 44 s y al volver no saltea ni repite |
| 29 | Esqueletos y fundidos | no se pudo probar | Con capturas no se puede juzgar el parpadeo |

### Lo publicado el 24 y el 25/12/2026

- **Retirar una propuesta de Responsable ya aceptada:** funciona. Dice «Ya aceptó ser Responsable: no se cambió nada» y el cargo sigue igual en la base.
- **Enlace para una persona del directorio:** funciona. Confirma el nombre y no deja una segunda ficha.
- **«Atrás» con cambios sin guardar en el editor:** funciona. Pregunta antes de salir.
- **«Reintentar» al publicar:** falla sin conexión en una reunión ya publicada; no aparece nada.

### Las cinco fallas de prioridad alta

Las cinco se arreglaron el 25/12/2026; el detalle está en [STATUS](../STATUS.md).

1. Sin conexión, la copia de la reunión muestra otras canciones y otros tonos que el Setlist.
2. Publicar sin conexión no avisa nada.
3. Guardar una parte de una pantalla borra lo escrito en otra (Setlist y Equipo).
4. El teclado se cierra después de cada actividad del campo rápido.
5. «Marcar equipo listo» se acepta con una tarea necesaria sin hacer.

### Comprobaciones aparte

- **Cancelar «¿Querés descartarlos?»:** respondiendo que no, la hoja queda abierta con lo escrito. Se comprobó haciendo que la página responda que no; el botón «Cancelar» del cartel de Chrome no se tocó.
- **Canción que parecía perderse:** no se pierde. El editor guarda solo a los 4 segundos y en ese momento ignora los toques.

### Límites

Las capturas quedaron en la computadora del propietario, fuera del repositorio. Los toques se hicieron por cable, no con el dedo. Una aceptación fuera de término (baja) se vio solo en la computadora. Al terminar se cerró la sesión del teléfono y se apagaron la app, la base local y la conexión por cable. No se cambió ningún ajuste del teléfono ni nada en producción.
