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
- **Sin mejora:** Bandeja, Ajustes de reuniones, Contenidos e Inicio del Integrante.
- **Sigue lento:** la primera visita después de un rato sin uso. La portada publicada tardó 3,57 s la primera vez y 0,45 s enseguida.
