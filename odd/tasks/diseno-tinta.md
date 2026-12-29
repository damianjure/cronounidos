# Diseño Tinta en la app

Objetivo: llevar a la app el estilo elegido en `docs/wireframes/exploracion-ui/`, primero en local. Rama `feat/diseno-tinta`, desde `origin/main` f627e2d.
Entrega: commits por parte, sin push ni PR hasta el OK del propietario. Pruebas: `npx vitest run <archivo>`; al final `npm run verify` por `vigia-run.py`.

## Specs

- **S1 · Orden pedido.** «commiteá los bocetos Hace el cambio en la app. Primero hacelo local a ver cómo queda y hace un recorrido de toda la app. Y después, solo das el ok ahí, hagamos el cambio en el celular.» Con el recorrido local hecho, se muestra y se espera el OK antes del celular.
- **S2 · Paleta Tinta.** Botones, selección y tarjeta destacada en tinta; el color queda para equipos y estados. Fondo claro `#e7e7ea` con tarjeta `#f6f6f7`; fondo oscuro lavado `#1d1d21` con tarjeta `#2a2a30`. Valores en `tinta.html`.
- **S3 · Equipos.** Ocho tonos, uno por equipo por orden de nombre, el mismo en toda la app, siempre junto al nombre.
- **S4 · Avisos y capas.** «en los modales quiero que sea oscuro y los que aparecen desde abajo también quiero que sean oscuros»; «en claro quiero que los toast sean negros»; «banco el borde en todos». El aviso corto es lavado en oscuro. El borde lleva color si dice algo y gris si no.
- **S5 · Letra del vivo.** Reloj y títulos de En vivo y Escenario en Nunito, peso 700, redondeada.
- **S6 · Inicio.** Como Itinerario: tarjeta oscura para lo primero y el resto en filas con los días que faltan. Con dos cosas el mismo día, la tarjeta es el día (`inicio-dos.html`).
- **S7 · Reunión.** Como Cápsulas, con todo lo que muestra hoy (partes dentro de cada actividad y lo demás).
- **S8 · En vivo.** Como Franjas: «Sigue» siempre abierto y el resto en franjas que se abren al tocar.
- **S9 · Resto de pantallas.** Las de `por-rol.html`, con el mismo estilo.
- **S10 · No cambia.** Datos, permisos, rutas, textos de la app (salvo los que muestre el boceto aprobado), ingreso ni logo. 44 px al tocar, nada bajo 14 px, contraste AA, claro y oscuro.
- **S11 · Cierre sin guardar.** «Seguir editando» es el botón principal de «¿Cerrar sin guardar?».

## Tasks

- [x] T1 · S2, S3, S4, S5 · tokens, tonos, capas y letra · inline · 35a1615
- [x] T2 · S6 · Inicio y filas con días · inline · 35a1615
- [x] T3 · S7 · Programa y editor en cápsulas · inline · 35a1615
- [x] T4 · S8 · En vivo y Escenario en franjas · inline · 35a1615
- [x] T5 · S9 · resto de pantallas por rol · inline · 35a1615
- [x] T6 · S1, S10 · recorrido local por rol, claro y oscuro, 360 y 1280 px · inline
- [x] T7 · DESIGN.md, DECISIONS.md, STATUS.md y PENDIENTES.md · inline

## Log

- L1 (28/12/2026), pedido original: «commiteá los bocetos Hace el cambio en la app. Primero hacelo local a ver cómo queda y hace un recorrido de toda la app. Y después, solo das el ok ahí, hagamos el cambio en el celular. ¿Te parece?»
- L2: bocetos commiteados en 214ce0d. `por-rol.html` va sin las capturas del «antes» (regla 9 de `AGENTS.md`).
- L3: `scripts/mapa/check.mjs` encontró la paleta vigente «Grafito y Ciruela» (`docs/DECISIONS.md:1222`) y seis tonos de equipo (`src/lib/team-tone.ts`). Este pedido las reemplaza.

- 28/12/2026 · Recorrido local (T6): 5 cuentas inventadas a 360 px en claro (230 vistas), 3 en oscuro (138), 2 a 1280 px en claro y oscuro (184); sin errores ni desbordes. En vivo con la reunión corriendo en tres momentos (normal, últimos 2 minutos, pasado). Menús, hojas, diálogo de cierre, aviso y día con dos actividades.
- Fallas halladas y corregidas: enlaces de los menús negros sobre negro en claro (`tests/dark-layers.test.ts`), manija tapada por «Mover» en escritorio, texto cortado en Escenario con demora larga, lista de reuniones pegada al borde, nombres de dos líneas encima de la fecha.
- 28/12/2026 · Celular real (S23, Chrome, con el OK del propietario): 5 cuentas inventadas, 2 en claro y 3 en oscuro (230 vistas), sin errores ni desbordes; En vivo y Escenario con la reunión corriendo; menús, hoja de agregar, ficha y «Publicar» abiertos con toques, en claro y oscuro. Sin fallas nuevas.
- Falta: push, PR y publicación, sin autorizar. No se corrió el e2e con cuenta.
