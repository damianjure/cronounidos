# Para el propietario al final (19/11/2026)

Cosas que necesitan a la persona (no se pueden hacer con `adb` ni con el teléfono solo). Ninguna se hizo; sus filas siguen «No se probó» en [CHECKLIST.md](CHECKLIST.md).

## Con el teléfono en la mano
1. **X1, abrir en Spotify/YouTube:** en `/canciones?q=Casa de la ma` («Casa de la mañana» tiene los dos enlaces) tocar el ícono de Spotify y el de YouTube; verificar que abren la app nativa y que el gesto atrás vuelve a Crono (instalar o iniciar sesión en esas apps no se hace por `adb`; el teléfono tiene ambas instaladas, F5 no las tocó).
2. **S31, TalkBack:** activar TalkBack y llegar a las flechas de mover un bloque (reordenar sin arrastre).
3. **S11, rotación y modo oscuro del sistema:** girar el teléfono con la mano y cambiar el tema del sistema en el editor y en una pantalla larga.
4. **S9, gesto Inicio y botones de 3 teclas:** cambiar la navegación del sistema y mirar que la barra inferior no quede bajo el indicador.
5. **Pantalla de bloqueo y desconectar el cable:** cerrar el editor con la pantalla bloqueada, desenchufar el cable y volver; es el caso real del respaldo local (F3-15) si se quiere probar con la app a la que el sistema le quita memoria.
6. **iPhone en pantalla de inicio (S14, S17, S22, S24):** fuera de esta pasada por no haber iPhone conectado; probar PWA standalone.

## Cosas de producción o de cuentas
7. **Correo de invitación del Supabase real (F1-01, alta):** pegar la plantilla `invite.html` ya corregida en el panel del Supabase de producción; en local la cuenta invitada cae a la plantilla inglesa y no puede canjear.
8. **Revisar el texto de la sesión vencida (F1-19):** decidir si `/ingresar` debe decir «Tu sesión venció» y guardar lo escrito. Hoy solo vuelve a `/ingresar`.
9. **Revisar F1-18:** decidir qué hace una oferta repetida del mismo equipo y cómo se muestra el estado de una invitación rechazada (hoy «Aceptada»).

## Para otra corrida automática (no necesita dedo)
- **F3-15:** cierre de pestaña y regreso del respaldo local con la red cortada hasta después de cerrar, con un valor válido; los otros caminos ya se probaron con copias plantadas.
- **C1, C8, M6 por spec:** correr `confirm-delete.spec.ts`, `flows.spec.ts` y `live-stage.spec.ts` y, si dan verde, marcarlos «Cubierto por emulación».
- **Reportes con Admin y feedback (F2):** sin probar.

## Añadido en F5 y F6 (19/11/2026)
- **Ícono unificado `song-provider-icon` (F5-14):** no está construido (plan §7 «planificado, no se ejecuta ahora»). Decidir si se hace; mientras tanto los íconos de Spotify y YouTube son monocromos y distintos en tres pantallas.
- **Mensaje sin conexión (F6-08):** decidir el texto cuando falla un envío por falta de red; hoy dice «Fue un problema nuestro».
- **Feedback de F2:** necesita un participante con cuenta en la reunión cerrada del fixture; es trabajo de fixture, no del propietario, pero no se hizo.

## Añadido en F7 (19/11/2026)
- **Bloquear la pantalla con el vivo abierto y desenchufar el cable** (fuera de alcance de la pasada automática): comprobar que al desbloquear el cronómetro sigue bien y que la pantalla se mantiene encendida mientras el vivo está abierto (la insignia de pantalla siempre encendida del vivo).
- **Splash de la PWA (S24) y apertura en frío con red lenta real:** el intento de capturar el splash con `adb` llegó tarde; mirarlo con la mano al abrir la PWA.
- **Instalar la PWA desde el menú de Chrome** («Instalar aplicación») además del botón de `/cuenta`: no se probó el camino del menú.

## Añadido en F8 y F9 (19/11/2026)
- **TalkBack (S31 y las tres pantallas del plan):** activarlo y recorrer `/inicio`, el editor y las flechas de mover; solo lo puede hacer una persona.
- **Rotación con la mano y letra grande real de Samsung:** solo se forzó `user_rotation` y se simuló la letra con zoom de Chrome (la escala del sistema no llega a las páginas).
- **Splash oscuro y PWA con tema oscuro del sistema (S24)** y **gesto Inicio / botones de 3 teclas (S9):** mirarlos con la mano.
- **Decisión S23:** ¿«Mi cuenta» debe avisar al salir con datos escritos?
