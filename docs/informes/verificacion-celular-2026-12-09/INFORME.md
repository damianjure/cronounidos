# Verificación con celular — 09/12/2026

Pasada en el Samsung (Chrome por CDP, build `/crono` local, Supabase local con datos ficticios) sobre las ramas `fix/errores-celular-09-12`, `feat/decididos-celular-09-12`, `feat/tres-decisiones-09-12` y `feat/setlist-subpantalla`. Capturas y registros por bloque en esta carpeta (`<bloque>/`, `<bloque>.log`).

## Resultado

| Punto | Qué se probó | Resultado |
|---|---|---|
| ALTA1 | «+ voz» agrega una voz en el Setlist | OK |
| ALTA2 | «AHORA» legible en vivo y en la vista escenario | OK (se arregló el caso «pasado de tiempo», ver abajo) |
| D1 | «Sigue» muestra la nota de la próxima actividad | OK («Pasar a la oración sin cortar la música») |
| D2 | «Marcaron «no puedo»» | OK |
| D3 | Multimedia ve «Abrir la playlist» cuando Música comparte | OK |
| D4 | «Equipo listo» con faltantes pide confirmación | OK |
| D5 | Tono de Música | OK |
| E1 / E1b | /compartir con Copiar, WhatsApp y «Público»; ⋮ de «Ver» con Compartir e Imprimir | OK |
| E2 | «Marcar listo» secundario | OK |
| E3 | «+» por canción, 44 px | OK |
| S1, S3, S6, S8, S12, S15 | Avisos de reunión cancelada, personas, sin «@», Multimedia, calendario del pastor, «diciembre» entero | OK |
| S11 | El vivo de otra persona se actualiza solo | OK |
| S13 | «Suspender acceso» pide confirmación | OK |
| S16 | Responder sin conexión | Falló y se arregló (`d05f5cd`): avisa «no se guardó» y la pantalla sigue |
| S5 | /pedidos | Sin pedidos para Multimedia; verificado antes en la Mac |

## Cambios hechos durante la pasada (pedidos o aprobados por el propietario)

- Avisos: sin barra lateral; la tarjeta que pide decisión lleva el borde de acento (`01da35b`, `9233e4e`: la pantalla estándar lo tapaba).
- «Repertorio» pasa a «Setlist» y es subpantalla de la reunión (`e750122`).
- Tarjeta de canción del Setlist: ⋮ con Subir/Bajar/Quitar canción, campos de 44 px alineados, «Quitar voz», un solo «Guardar» (`c3f428a`, `e0e9746`).
- Vivo: revisión completa con 9 arreglos (`1db56d9`), detalles a 360 px (`149ec8f`) y «AHORA» pasado de tiempo legible, «ya» y «Prepararse» en recuadro (`06ec4a9`).

Todo medido con `scripts/medir-aire.mjs` a 360 px en claro y oscuro: sin huecos fuera de regla en Setlist, vivo y la pantalla de quien sigue el vivo.

## Hallazgos nuevos (en `docs/PENDIENTES.md`)

- Reuniones pasadas o terminadas siguen pidiendo «Confirmar» en «Necesitan tu decisión».
- Pedido aparte: revisión completa del armado del programa (bloques, subbloques, círculos de la línea que a veces se superponen).

## Límites de la prueba

- La reunión de prueba «Vivo de prueba completo» quedó horas abierta: con un desfase de horas el reloj grande de la vista escenario baja a dos líneas y «Pasado 4 h 31 min» no entra. En un culto real (minutos) entra.
- No se corrieron la suite completa ni los e2e del vivo que ahora sueltan el control desde el ⋮.
- Reuniones locales creadas para la prueba: «Vivo de prueba» y «Vivo de prueba completo» (duplicadas con la función de la app).
