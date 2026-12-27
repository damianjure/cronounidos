# Optimización: buscar la mejora de 10 veces

Objetivo: que Crono US responda mucho más rápido haciendo exactamente lo mismo. Rama `perf/diez-veces`, desde `origin/main` `1ff8647`. Un PR; un commit por mejora. Pruebas: `vitest`, `npm run verify` una vez al final. Tope: 4 horas desde las 17:26 del 26/12/2026.

## Specs

- **S1.** «que Crono US vaya mucho más rápido y siga haciendo exactamente lo mismo que hoy»: mismos datos, orden, permisos y textos, por rol.
- **S2.** «Buscala en serio. Si no existe, decímelo con números: no la inventes ni la infles.»
- **S3.** Nunca sin el sí del propietario: «Escribir, borrar o aplicar migraciones en el Supabase real, enviar correos o avisos, fusionar, publicar o instalar dependencias nuevas»; «Cambiar lo que se ve, los textos, los permisos o cuánto puede tardar en verse un dato nuevo»; «Debilitar el control de sesión, los permisos por fila (RLS) o las pruebas para ganar tiempo».
- **S4.** Medir pantallas por rol (Admin, Programa, Responsable, Integrante): primera visita, cambio de pantalla, volver y guardar; ms hasta el contenido útil, consultas totales y en fila, peso; 360 px con CPU ×4 y escritorio; sin demora y con demora por viaje; volumen normal y ×10; SQL, arranque y tests.
- **S5.** «La misma prueba y los mismos datos, tres veces antes y tres después, alternadas y con los demás agentes parados. Vale la del medio.» «Si la mejora no supera la variación normal entre corridas, deshacela y anotá por qué.»
- **S6.** Caché: decir cuándo vence, qué la borra y qué pasa al cerrar sesión, cambiar de cuenta o perder un permiso. «Nunca lo compartas entre personas.»
- **S7.** Otro subagente, que no escribió el cambio, intenta romperlo. Pantallas tocadas con cada rol, a 360 px y en escritorio. Cada prueba nueva se rompe a propósito.
- **S8.** Permisos y migraciones, en una tanda aparte, revisada por `rls-reviewer`.
- **S9.** `npm run verify` una vez, push y un PR sin fusionar. Informe con la tabla pedida.
- **S10.** «Segui intentando mejorar y optimizar. Mira otros lugares que no viste y revisa esos que ya sabes pero no tocaste. No mientas y hagas cosas raras»

## Tasks

- [x] T1 · S4 · Medir hoy (real y local) · en línea
- [x] T2 · S2, S4 · Lista ordenada · en línea
- [x] T3 · S1, S3, S5, S6 · Mejoras M1 a M9, un commit cada una · en línea · `f7a67a6`, `4496d1f`, `3ddf073`, `4fb6627`, `af04f0c`, `cf7d8ff` y las tres migraciones
- [x] T4 · S7, S8 · Revisión adversarial, `rls-reviewer` y recorrido por rol
- [x] T5 · S9 · Verificar, subir y abrir el PR · PR 643, `172cb93`
- [x] T6 · S1, S2, S5, S10 · Segunda tanda: lo que no se había medido y lo que había quedado · en línea
- [x] T7 · S7, S8, S10 · Romper la segunda tanda, `rls-reviewer` y recorrido por rol
- [x] T8 · S9 · Verificar de nuevo y actualizar el PR 643 · `2c72c04`
- [x] T9 · Fusionar y aplicar las cuatro migraciones · `a823120`

## Lista (lo que nota quien usa la app)

Servidor local, 45 ms agregados por viaje a Supabase. «En fila» es la cadena más larga de consultas que se esperan entre sí.

| | Dónde | Hoy | Causa | Riesgo |
|---|---|---|---|---|
| M1 | Todas las pantallas | menú antes que la página | `layout` esperaba el menú para empezar a leer la pantalla | bajo |
| M2 | Personas de la reunión, Mi área | 1,8 s y 1,6 s | la planilla recorre toda la tabla de asignaciones una vez por equipo: ocho lecturas de ~700 ms a la vez | bajo |
| M3 | Programa de la reunión, Mi equipo, Mi cuenta, Mi área, fichas | 0,6 a 1,4 s; 9 a 20 en fila | lecturas independientes, una detrás de la otra | bajo |
| M4 | Inicio | 0,7 a 0,9 s; 10 a 12 en fila | la segunda ronda espera a toda la Bandeja, que solo da un número | bajo |
| M5 | Biblioteca de canciones y toda lectura con permisos por fila | buscar: 292 ms reales de promedio | `can` e `is_member` se planifican de nuevo en cada fila; la biblioteca pregunta el permiso por canción | permisos: migración, necesita el sí para aplicarse |
| M6 | Guardar una reunión | 574 ms reales de promedio | cada guardado lee tres veces la lista de zonas horarias del servidor (unos 220 ms la primera vez) | migración |
| M7 | Quién sirvió antes (Personas, editor, Mi área) | 293 a 321 ms | la consulta partía de `assignments` y revisaba el permiso de toda la historia antes de mirar la fecha | bajo |
| M8 | Quién está a cargo (Programa) | 54 ms, 128 con la pantalla entera | cuatro permisos preguntados por cada persona asignada | permisos: migración |
| M9 | Recursos, Reuniones, Nueva reunión, Más, Observación | 0,3 a 0,9 s | lecturas en fila | bajo |

Necesitan otra decisión del propietario: mantener tibia la base (tras un minuto sin uso, el primer viaje tarda 200 a 350 ms más), validar la sesión sin viaje en cada pedido (`getClaims`; una sesión cerrada en otro aparato valdría hasta que venza) y guardar pantallas ya vistas (`staleTimes`; cambia cuánto tarda en verse un dato nuevo).

## Medidas de hoy

### Datos reales (solo lectura, 26/12/2026)

- Portada publicada sin sesión, desde la Mac: primera visita 3,57 s; repetida al segundo, 0,45 y 0,44 s.
- `public_agenda` en los registros de 24 h: mediana 964 ms, p95 1360 ms (59 pedidos); `public_now`, que sale justo después, 50 ms.
- `public_now` directo a Supabase, misma consulta: en frío 824 ms, después 188 y 79 ms; tras 8 s, 97; tras 25 s, 439; tras 45 s, 232.
- `auth/v1/health`, que no consulta la base, también tardó 982 ms una vez en frío.
- Un viaje de una consulta trivial con todo tibio: 24 a 74 ms.
- Consultas con más peso desde el 23/10 (promedio): `search_song_library` 292 ms, `library_song_artists` 287, `save_editor_snapshot` 575, `confirmation_meetings` 133, `meeting_blocks` con sus partes 87 a 91, `meeting_list` 46.
- `memberships` se leyó 4.269 veces y `my_welcome` (una por apertura de Inicio), 180.
- 3 cuentas y 10 reuniones: sin uso real todavía.

## Log

- **L1 (26/12/2026).** Pedido del propietario: «Arrancá», sobre el prompt adaptado que se le mostró; a «¿Qué es lo que más lento notás?» respondió «¡Proba todo!»; a tiempo y plan, «4 horas, plan Max». El prompt aprobado es la fuente de S1 a S9 y, además, autoriza la lectura de tiempos en Vercel y en el Supabase real, y la subida de la rama con su PR.
- **17:43 a 17:47.** App de hoy compilada y medida: 31 pantallas, 4 roles, 45 ms por viaje, 2 pasadas (`base-45.json`, fuera del repositorio).
- **M5, elección.** Probados cuatro conjuntos sobre copias privadas de la base local: pasar a `plpgsql` 2, 12, 60 o 150 funciones. Suma de siete consultas (Integrante, conexión tibia): hoy 117 a 133 ms; 2 funciones 56 a 66; 60 funciones 40 a 42. Se eligen 2: casi toda la ganancia con un cambio chico. Mismas filas en 17 tablas para 6 cuentas.
- **Descartado.** Una sola ronda en Calendario: `calendar-page.test.ts` exige no pedir nada más si el calendario está prohibido; quedó en dos rondas.
- **Pedido del propietario, 18:01 (26/12/2026).** «Podes mientras tanto probar otras mejoras que sean mayor al 2x». Salieron M6 a M9.
- **Pedido del propietario, 18:31 (26/12/2026).** «Cuando termine, seguí con el recorrido por rol».
- **Descartado: pasar a `plpgsql` todas las funciones de permisos.** Unas lecturas mejoran hasta 2 veces y `get_meeting_confirmations` pasa de 7 a 33 ms.
- **Descartado: mejorar la Bandeja.** Preguntar antes quién salió del equipo no la hizo más rápida; quedó porque le saca unos 50 ms a Inicio de Admin.
- **18:24 a 18:36, comparación final.** Tres rondas alternadas, 45 ms por viaje, 88 combinaciones de pantalla y rol. Los resultados están en [PERFORMANCE](../../docs/PERFORMANCE.md). Mismos textos, enlaces y campos en las 88, con y sin las migraciones.
- **Recorrido por rol.** 25 pantallas, 4 roles, 360 y 1280 px: 200 vistas comparadas con la app de hoy. Mismos textos, controles, destinos y desbordes, sin errores nuevos. En 11 la imagen difiere en el borde de algunas letras; la app de hoy comparada consigo misma da la misma variación (3 de 28).
- **Pruebas rotas a propósito.** 19 reglas: 18 detectadas. La que faltaba (una cuenta sin aprobar no entra) sumó su caso en `permisos-plan-guardado`.
- **Revisiones.** Código: otro agente, sin hallazgos altos ni medios. Migraciones: `rls-reviewer` aprobó las tres.
- **Error corregido.** La primera medida sin demora no valía: los servidores de prueba ya no existían y se midieron páginas de error. Se rehízo; el resultado válido es el de PERFORMANCE.
- **Risk: item 2 (permisos).** Las migraciones `20270218131700` y `20270218131900` tocan comprobaciones de permisos: las revisó `rls-reviewer`, en commits propios. El resto del código: Risk: none.
- **Pedido del propietario, 19:05 (26/12/2026).** «Segui intentando mejorar y optimizar. Mira otros lugares que no viste y revisa esos que ya sabes pero no tocaste. No mientas y hagas cosas raras». Salió la segunda tanda (S10).
- **Segunda tanda, medida.** 16 pantallas, 4 roles, tres rondas alternadas: 64 combinaciones, ninguna con contenido distinto, con y sin la migración. Resultados en [PERFORMANCE](../../docs/PERFORMANCE.md).
- **Segunda tanda, recorrido.** 26 pantallas, 4 roles, 360 y 1280 px: 208 vistas con los mismos textos, controles, destinos y errores. Las pocas diferencias de imagen son bordes de letras y cambian de una pasada a otra; la app anterior comparada consigo misma da lo mismo. Asignar a una persona se probó en las dos versiones: mismo resultado y mismo aviso.
- **Segunda tanda, revisiones.** Código: otro agente, dos hallazgos bajos; uno se deshizo (Repertorio) y el otro quedó anotado en PERFORMANCE. Migración: `rls-reviewer`, sin diferencias de comportamiento; encontró huecos en su prueba, ya cubiertos.
- **Pruebas rotas a propósito, segunda tanda.** En la primera pasada tres pruebas nuevas no detectaban el error que decían cuidar. Se reforzaron: las 18 reglas se detectan.
- **Corregido.** Se había anotado que 16 archivos de prueba rearman la base en cada prueba. Es falso: la preparan una vez y solo reponen datos. El pendiente se borró.
- **Pausa y sí del propietario (26/12/2026).** Cuatro fallas seguidas al ampliar la prueba de la migración, por datos inventados que la base rechazaba. «Sí, seguí con esos tres pasos».
- **Risk: item 2 (permisos).** `20270218132000` toca una comprobación de permisos: commit propio y `rls-reviewer`. El resto: Risk: none.
- **Sí del propietario para fusionar y aplicar (26/12/2026).** «Dale y fusiona», en respuesta a la pregunta por el PR 643 y las cuatro migraciones.
- **Producción (26/12/2026).** Antes: 509 migraciones y las funciones viejas idénticas a las del repositorio. Después: 513, con el mismo historial que los archivos, y cada función igual a su archivo, con el mismo dueño y los mismos permisos. Quien no tiene sesión sigue viendo 0 filas. La publicación terminó bien y no hay errores nuevos en los registros. No se recorrió con sesión.
- **Revisión de Gentle AI.** Commit `6d0d486` (migración `20270218132000`), riesgo y confiabilidad: aprobada sin hallazgos. La rama entera supera el tamaño que admite.
