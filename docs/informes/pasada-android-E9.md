# Pasada en Android — E9 «Público e instalación» (14/11/2026)

Teléfono Samsung SM-S911B, Chrome. Las pruebas sin sesión se hicieron en el Mac (Chrome con emulación Pixel 7, contexto limpio); la instalación y el corte de cable las hizo el dueño con los dedos.

## Qué se hizo
- Agenda pública sin sesión, enlace público de reunión, `/unirse`, `/registro`, `/demo/*`, manifest y service worker.
- Sin red por depurador (Inicio, Cronograma, Personas, agenda pública).
- Instalación real en el teléfono y apertura sin cable (dueño).

## Resultados
- Agenda pública `/`: 0,7 s, sin desborde. Muestra día, hora y duración; **no muestra el título de la reunión** (ítem 40 sigue igual) ni distingue canceladas/pasadas (solo lista futuras).
- Reunión publicada por enlace: «Agenda de la reunión», con actividades. Cerrada, borrador o inexistente: «No encontramos esta reunión» (no filtra su existencia).
- `/unirse` sin token: «Enlace no válido» con salida a la agenda. `/registro` carga bien. `/demo/*`: «No encontramos esta página» (el plan los listaba; ya no existen).
- Manifest correcto (standalone, 3 iconos, maskable). Service worker activo, caché `chrono-public-shell:crono:v7`.
- Instalación: la app se instaló como WebAPK (13:11) y abre en modo independiente. Se conectó con la sesión ya iniciada.
- Sin cable (dueño): «Estoy sin conexión», muestra «mis asignaciones» y ofrece «Volver a intentar». Funciona, pero el dueño no sabe si debería mostrar algo más: solo ve eso.
- Sin red por depurador: Inicio, Cronograma y Personas se leen de caché con «Sin conexión. Ves la última copia guardada.».

## Fricciones
1. Sin conexión, las pantallas en caché muestran «Ingresar» en la cabecera aunque la sesión sigue iniciada.
2. Personas (datos de administración) queda en caché del dispositivo; revisar qué pasa con esa caché al cerrar sesión.
3. La pantalla sin conexión de la app instalada solo muestra asignaciones: no explica qué se puede hacer sin red, ni cuándo fue la última copia.
4. Hay dos WebAPK instalados en el teléfono (uno de 29/10: reinstalación de pruebas anteriores); confirmar que no choquen.
5. Agenda pública sin título de reunión (ítem 40).
6. `/demo/*` quedó en el plan pero no existe.

## Arreglos numerados
1. Mostrar el título (o tipo) de cada reunión en la agenda pública.
2. Cabecera correcta sin conexión (estado de sesión conocido).
3. Revisar y vaciar caché de datos privados al cerrar sesión.
4. En la pantalla sin conexión: hora de la última copia y qué falta (cronograma, agenda).
5. Quitar `/demo/*` del plan o restaurarlas.

## No probado
- Web Push (diferido por el plan), instalación desde «Continuar con instalación» de Configuración, feedback (ítem 31), apertura sin red tras cerrar sesión.

## Datos a limpiar
- Quitar los dos WebAPK del teléfono al final; capturas E9-* en `docs/informes/pasada-android/`.
