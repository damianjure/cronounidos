# Rendimiento: línea base móvil de laboratorio — 16/10/2026

## Alcance real

Tres pasadas secuenciales con **Lighthouse 13.5.0**, Chrome headless 155, build de producción local de `de99f2d` (documentación posterior no cambia código), ruta `/` en `http://127.0.0.1:3102`. Build sin conexión Supabase: agenda vacía + aviso de configuración. **No representa una agenda poblada, editor autenticado, consultas RLS remotas ni dispositivo físico. No cierra el gate de rendimiento del MVP por sí sola.**

Emulación mobile 412×823, DPR 1,75; throttling simulado: RTT 150 ms, throughput 1638,4 Kbps y CPU ×4. Storage reseteado por Lighthouse, perfiles propios sin extensiones. No se modificaron dependencias/lockfile del proyecto ni cachés privadas de la aplicación; Lighthouse se ejecutó mediante npm exec con versión fijada. Los reportes no registraron runtimeError ni warnings.

| Medida | Pasada 1 | Pasada 2 | Pasada 3 | Mediana |
|---|---:|---:|---:|---:|
| Performance /100 | 89 | 99 | 99 | 99 |
| Accessibility /100 | 100 | 100 | 100 | 100 |
| Best Practices /100 | 100 | 100 | 100 | 100 |
| FCP (ms) | 761 | 764 | 759 | 761 |
| LCP (ms) | 2592 | 2050 | 2041 | 2050 |
| TBT (ms) | 337 | 18 | 16 | 18 |
| CLS | 0 | 0 | 0 | 0 |
| Transferencia (bytes) | 185076 | 187171 | 184704 | 185076 |

Se conserva explícitamente el resultado inicial de 89; no elegir solo la mejor pasada ni interpretar la mejora entre pasadas como una optimización de código (no hubo cambios). La variabilidad y el calentamiento del host/browser influyen; repetir con carga representativa. Accessibility 100 tampoco reemplaza navegación asistida/manual. [Cómo interpretar puntuaciones y variabilidad](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring).

## Hallazgos y límites

Lighthouse señaló JS parcialmente no utilizado en chunks del runtime, CSS bloqueante (~6,5 KB) y limitación de bfcache por `no-store`. No hay todavía evidencia causal para cambiar arquitectura o caché por estos avisos. **No relajar `no-store` ni privacidad para ganar puntuación.** Antes de Production medir agenda poblada y operaciones de editor/live/feedback con backend real, especialmente primera carga en un móvil modesto, y volver a comprobar PWA física iOS/Android.

Reportes locales JSON/HTML: `/tmp/crono-public-mobile-{1,2,3}.report.{json,html}`; diagnóstico `/tmp/crono-lighthouse.log`. Son artefactos temporales, no un reporte cloud ni monitoreo de usuarios reales.

## Reproducción

Con build de producción local disponible y puerto 3102 libre:

```sh
npm run build
npm run start -- --port 3102
# En otra terminal, sin un navegador personal conectado:
for n in 1 2 3; do
  CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
    npm exec --yes --package=lighthouse@13.5.0 -- lighthouse http://127.0.0.1:3102 \
    --only-categories=performance,accessibility,best-practices \
    --chrome-flags='--headless --no-sandbox' \
    --output=json --output=html --output-path=/tmp/crono-public-mobile-$n --quiet
done
```

La medición registrada usó el build ya aprobado por `npm run check`, no un servidor de desarrollo. Adaptar CHROME_PATH al host; no deshabilitar protecciones de un navegador personal. El servidor temporal se detuvo al finalizar.

## Nota del 07/12/2026: menú lateral y precargas del calendario

Una revisión del escritorio con un build de producción local (1280 y 1920 px, 5 roles, 21 pantallas) encontró que el menú lateral se cargaba en el navegador después del primer pintado y corría la página 248 px (CLS 0,13–0,18 en casi todas las pantallas). El commit `9978784` (PR #320) lo manda armado desde el servidor, reutilizando la comprobación de acceso ya cacheada de la petición, y quita la precarga de «Nueva reunión» de los «+» de cada día del calendario (~30 pedidos menos por visita). Después del cambio el CLS de esas pantallas quedó en 0; el primer byte espera las consultas del menú (de ~15 a ~50 ms en local). Medido con el build local, no con la línea base móvil de arriba, que sigue siendo la del 16/10/2026. Lo que queda abierto de esa revisión está en [PENDIENTES.md](PENDIENTES.md) › «Escritorio y rendimiento».

## Nota del 26/12/2026: menos viajes en fila a la base

El tiempo de una pantalla es casi siempre la cadena más larga de lecturas que se esperan entre sí, por lo que tarda cada viaje a Supabase. Se agruparon las que no dependían unas de otras y se corrigieron tres consultas que preguntaban un permiso por fila. No cambian datos, textos, permisos ni cuánto tarda en verse un dato nuevo: no se agregó ninguna caché.

**Cómo se midió:** build de producción local, datos ficticios, 45 ms agregados por viaje (lo que tarda un viaje real con todo tibio). Hoy y después, tres rondas alternadas; vale la del medio. «Después» incluye las tres migraciones; sin ellas la mejora es algo menor. Es una medida local: falta repetirla en la app publicada.

Respuesta del servidor, en ms:

| Pantalla | Rol | Hoy | Después sin migraciones | Después |
|---|---|---|---|---|
| Reunión › Personas | Programa | 1742 | 611 | 614 |
| Mi área | Programa | 1528 | 602 | 573 |
| Mi equipo | Responsable | 1369 | 557 | 538 |
| Reunión › Programa (editor) | Programa | 1224 | 563 | 563 |
| Reunión › Programa (consulta) | Integrante | 1060 | 512 | 350 |
| Reunión › En vivo | Responsable | 860 | 412 | 414 |
| Reunión › Material | Programa | 606 | 276 | 271 |
| Mi cuenta | Integrante | 698 | 422 | 415 |
| Inicio | Admin | 720 | 439 | 422 |
| Inicio | Integrante | 304 | 308 | 290 |
| Bandeja | Admin | 631 | 626 | 594 |

Hasta ver el contenido, en el navegador, a 360 px con el procesador frenado 4 veces (Programa), en ms:

| Paso | Hoy | Después |
|---|---|---|
| Abrir la reunión | 1654 | 662 |
| Ir a Personas | 1818 | 733 |
| Volver a Programa | 1351 a 1414 | 643 a 677 |
| Ir a En vivo | 791 | 546 |
| Abrir Inicio | 935 | 770 |
| Volver atrás a Inicio | 39 | 41 |

- **Consultas sueltas:** quién está a cargo en el programa, de 54 a 3 ms; quién sirvió antes, de 293 a 321 ms a 28 a 55; buscar canciones, de 47 a 2 ms (de 541 a 2 con diez veces más datos); guardar una reunión, de 48 a 20 ms.
- **Con diez veces más datos** (una sola ronda): entre 2 y 2,7 veces más rápido en Mi área, Mi equipo y la consulta de la reunión.
- **Sin la demora de red** (una sola ronda; mide solo el trabajo del servidor y la base): Mi área 802 a 97 ms, el editor 831 a 198, Personas 931 a 238. Es la mejora más grande y no es la que se nota: con la app publicada manda el tiempo de cada viaje.
- **Sin mejora en esta tanda:** Bandeja (mejoró en la siguiente), Ajustes de reuniones, Contenidos e Inicio del Integrante.
- **Sigue lento:** la primera visita después de un rato sin uso. La portada publicada tardó 3,57 s la primera vez y 0,45 s enseguida.

### Segunda tanda, el mismo día: las pantallas que habían quedado

«Antes» es la rama con la primera tanda ya puesta. Mismas condiciones: 45 ms agregados por viaje, tres rondas alternadas, vale la del medio. «Después» incluye la migración `20270218132000`; sin ella la mejora es algo menor. Respuesta del servidor, en ms:

| Pantalla | Rol | Antes | Después sin la migración | Después |
|---|---|---|---|---|
| Equipo de la reunión | Admin | 718 | 386 | 309 |
| Reuniones | Admin | 631 | 472 | 336 |
| Reuniones | Programa | 546 | 428 | 310 |
| Mi servicio › Disponibilidad | Responsable | 567 | 292 | 301 |
| Mi servicio › Disponibilidad | Integrante | 779 | 487 | 471 |
| Observación | Admin | 613 | 435 | 340 |
| Resumen de la reunión | Responsable | 509 | 301 | 298 |
| Bandeja | Admin | 648 | 507 | 411 |
| Bandeja | Responsable | 596 | 520 | 500 |
| Bandeja | Integrante | 498 | 358 | 320 |
| Ficha de una persona | Admin | 675 | 444 | 461 |
| Reunión › Personas | Programa | 703 | 698 | 607 |
| Reunión › Programa (editor) | Programa | 616 | 616 | 552 |
| Reunión › En vivo | Admin | 447 | 447 | 353 |

En el navegador, a 360 px con el procesador frenado 4 veces: abrir la ventana de Publicar, de 928 a 444 ms (5 repeticiones); asignar a una persona a un puesto, de 1024 a 875 ms (3 repeticiones).

- **Consulta suelta:** las confirmaciones de una reunión, de 57 a 11 ms.
- **Sin mejora:** Mi servicio en sus otras pestañas, Nueva reunión para quien no la puede crear, y Reuniones, En vivo e Inicio del Integrante. Ya estaban cerca del mínimo: tres viajes en fila, unos 230 ms.
- **Se probó y se deshizo:** adelantar «a quién preguntarle» en Personas de la reunión (no acortaba la espera) y el equipo del día en Repertorio (casi no ganaba y sumaba consultas rechazadas a quien no es de Música).
- **Única diferencia de comportamiento:** en la Bandeja de Admin, si falla la lectura de las cuentas ya aprobadas, las pendientes se muestran igual. Antes toda la parte de cuentas daba error, aunque esa lectura no se usa ahí.

## Nota del 27/12/2026: la primera entrada a Inicio

**Dónde se iban los 2 segundos.** Con la visita automática activa, entrar a Inicio tras casi 5 minutos sin uso tardaba 2,1 y 2,5 s en un Samsung S23. Los registros de Supabase de esas dos entradas muestran que casi todo era Supabase despertándose, no la conexión del celular:

| Paso, uno detrás de otro | Tras ~5 min sin uso | Con uso reciente |
|---|---|---|
| Comprobar la sesión | 683 y 781 ms | 95 ms |
| Leer el acceso de la persona | 302 y 385 ms | 140 ms |
| La tanda grande de Inicio (unas 25 lecturas) | 353 y 422 ms | 181 ms |

Supabase se duerme de a poco. Mediana de lo que tardó en contestar según el tiempo sin pedidos, en 23 horas de registros: 145 ms con 5 a 15 s, 320 con 30 a 60 s, 720 con 2 a 5 minutos y más de 1000 con más de 5. Son pocas muestras por tramo (de 4 a 20).

**Qué cambió.** En Inicio, y solo al abrirlo (no en las acciones), el proxy ya no espera a Auth: la página lo consulta con `getUser()` mientras lee el acceso y todo lo que no depende de la iglesia ni de un permiso. `requireAccess()` no deja pasar nada hasta que Auth contesta, y lo leído se descarta si la sesión no vale o es de otra cuenta. Cada lectura la sigue autorizando la base con RLS.

**Medida local.** Builds de producción de las dos versiones, alternados, dos o tres repeticiones. Supabase dormido se imita con los tiempos de arriba: 560 ms para despertar y 340 por abrir cada conexión, hasta 10. Respuesta del servidor, en ms:

| Rol | Dormida, antes | Dormida, después | Despierta (45 ms por viaje), antes | Después |
|---|---|---|---|---|
| Admin | 1735 | 1205 | 378 | 274 |
| Programa | 2080 | 1564 | 723 | 636 |
| Responsable de Música | 2004 | 1459 | 672 | 564 |
| Integrante | 1629 | 1118 | 326 | 210 |

La pantalla sale idéntica y con la misma cantidad de pedidos. Es una simulación: falta repetirla publicada.

- **Dos diferencias:** si Auth está caído, Inicio vuelve a pedirse una vez (`?comprobar=1`) y muestra el mismo mensaje que antes. Si la sesión se cerró en otro aparato, la cookie de sesión y la copia sin conexión se borran al pasar a Ingresar, un pedido después que antes; si la conexión se corta justo en el medio, quedan hasta el próximo pedido que llegue al servidor.
- **Se probó y se deshizo:** adelantar el pedido de la página mientras arranca `sw.js` (navigation preload). En Chrome de escritorio no hubo diferencia clara (68 contra 61 ms).

## Nota del 27/12/2026: el mensaje de escenario

**Qué pasaba.** Cada cambio del vivo sale por dos avisos: uno rápido (la pantalla lee en hasta 0,4 s) y uno lento, repartido en hasta 2,5 s para que no lean todos los aparatos juntos. Un mensaje no sube la versión de la reunión, así que las pantallas descartaban el rápido y esperaban el lento. Ahora comparan también la hora del aviso con la de su última lectura.

**Medida local.** Dos builds de producción, 45 ms por viaje, 7 mensajes por versión, del toque a verlo en pantalla:

| Pantalla | Antes, mediana (rango) | Después |
|---|---|---|
| En vivo | 1608 ms (726 a 2912) | 467 ms (352 a 557) |
| Vista escenario | 1683 ms (533 a 3092) | 568 ms (399 a 743) |
| Quitar el mensaje, Vista escenario (una sola medida) | 2263 ms | 629 ms |

- **Costo:** cada pantalla abierta lee una vez más por mensaje, porque el aviso lento sigue llegando. Es lo mismo que ya pasaba al avanzar de actividad.
- **Los mensajes a equipos no cambiaron:** se confirman en 0,24 s y llegan en unos 0,7 s.

## Lectura para ProDeck — 28/12/2026

`GET /api/pantalla/reunion` hace una sola consulta a la base por pedido. Medido en la Mac contra la compilación de producción y la base local, con una iglesia inventada de 152 reuniones y una en vivo de cinco actividades. La respuesta pesa 1,1 KB.

| Caso | Pedidos | Mediana | p95 | Máximo |
|---|---:|---:|---:|---:|
| Un pedido cada 5 s, como ProDeck | 12 | 48 ms | 57 ms | 57 ms |
| Pedidos seguidos | 200 | 6,3 ms | 10,5 ms | 20,3 ms |
| Sin clave (401, no consulta la base) | 100 | 1,1 ms | 1,9 ms | 3,9 ms |
| Solo la función de la base, conexión nueva | 30 | 9,3 ms | 14,2 ms | 14,7 ms |

Publicado hay que sumar la red entre la cabina, Vercel y Supabase: falta medirlo.

## Nota del 30/12/2026: Supabase ya no se duerme

La base pide `/auth/v1/health` una vez por minuto (migración `20270218141000`, ver [DATABASE](DATABASE.md)). Medido en los registros de la base real, con el mismo pedido:

| Pedido | Casos | Total | Fuera del servicio (puerta de entrada y red) |
|---|---:|---:|---:|
| Tras 11 minutos sin pedidos | 1 | 821 ms | 738 ms |
| Con un pedido por minuto | 7 | 107 ms (52 a 214) | 66 ms (33 a 95) |

- El caso dormido es uno solo, pero coincide con los registros del día anterior: comprobar la sesión tardó unos 750 ms tras dos minutos o más sin uso (5 casos).
- **No se midió una pantalla entera.** Comprobar una sesión hace más trabajo que este pedido: Auth y la API de datos todavía abren sus conexiones a la base en la primera visita, y eso no cambia.

## Nota del 30/12/2026: recorrido completo y Contenidos

Se midieron 31 pantallas con cuatro roles: build de producción local, datos ficticios, 45 ms agregados por viaje, 360 px, procesador frenado 4 veces, tres vueltas. Mediana del servidor 286 ms y del contenido visible 560 ms (máximo 1.120), sin errores en el navegador ni desbordes horizontales. La única que se apartaba era Recursos › Contenidos.

**Qué cambió.** Contenidos hacía 12 viajes en fila. Las mismas 40 lecturas se piden juntas cuando no dependen entre sí, y quedan 8. Lo cuida `tests/contents-load-rounds.test.ts`. No hay caché ni cambios de datos o permisos.

Antes y después alternados, mediana de 8 pedidos (3 en «pasadas») y 4 aperturas (2 en «pasadas»), en ms:

| Vista | Rol | Servidor, antes | Después | Contenido visible, antes | Después |
|---|---|---:|---:|---:|---:|
| Por reunión, próximas | Admin | 743 | 532 | 868 | 724 |
| Por reunión, próximas | Programa | 778 | 526 | 816 | 620 |
| Por reunión, pasadas | Admin | 762 | 525 | 984 | 688 |
| Por reunión, pasadas | Programa | 763 | 514 | 792 | 616 |
| Catálogo | Admin | 777 | 511 | 1000 | 884 |
| Catálogo | Programa | 752 | 522 | 796 | 608 |
| Materiales (control, sin cambios) | Admin | 451 | 450 | 588 | 600 |

- Textos, enlaces, botones y campos son idénticos en las tres vistas y los dos roles.
- **Se dejan como están:** Programa y Personas de la reunión, Mi área y En vivo (330 a 530 ms). La ganancia posible es chica.
- Es una medida local: falta la app publicada, con sesión real y en celular.

## Nota del 30/12/2026: volver a una pantalla ya vista

**Qué cambió.** Inicio, Reuniones, Calendario, Mi servicio, Equipo, Recursos y Personas se recuerdan 30 segundos (`unstable_dynamicStaleTime`). Una acción que llama a `revalidatePath` las olvida todas; el editor, que guarda sin redibujarse, avisa con `noteSaved()`.

**Medida local.** Build de producción a 360 px, con una red simulada de 100 ms por viaje. Del toque a ver el contenido, mediana de 4 vueltas:

| Rol | Pantalla | Antes | Después |
|---|---|---:|---:|
| Admin | Inicio | 326 ms | 17 ms |
| Admin | Reuniones | 318 ms | 31 ms |
| Integrante | Inicio | 326 ms | 41 ms |
| Integrante | Reuniones | 317 ms | 14 ms |

- **La primera vuelta a Inicio** después de ingresar sigue tardando unos 310 ms: la página con la que arranca la app no queda recordada.
- **Un cambio propio** hecho en el editor se vio en la lista a los 170 ms de volver, dentro de los 30 segundos.
- **Al cambiar de cuenta** en el mismo aparato, la segunda persona vuelve a pedir todo.
- Falta medirlo publicado y en un celular real.

## Nota del 01/01/2027: seguir el vivo y la foto de perfil

App compilada en la Mac, celular simulado, datos ficticios, mismo recorrido antes y después.

| Qué | Antes | Después |
| --- | --- | --- |
| Seguir el vivo 30 s, sin avisos instantáneos: pedidos a Vercel | 37 | 7 |
| En esos 30 s: lecturas del servidor | 105 | 0 |
| Volver a la pantalla: pedidos a Vercel | 12 | 1 |
| Cambiar de pantalla, con foto: pedidos directos a la base | 5 (9 en «Más») | 1 |

- **Hoja de estilos:** cada pantalla baja los estilos de toda la app y usa entre el 6 y el 8 %. Separarlos ahorraría, como mucho, medio segundo en la primera visita con 4G lenta. No se hizo.
- **Sin medir:** celular real, app publicada y muchos celulares en el mismo wifi.
