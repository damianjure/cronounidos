# Pasada Android real — informe final (19/11/2026)

Teléfono Samsung SM-S911B, build de producción bajo `/crono`, Supabase local. Detalle por etapa en `docs/informes/pasada-android-2/` (F1, F2, F3, F4, F5, F6, F7, F8, F9), capturas 001–622 en `docs/informes/relevamiento-ui-celular-2026-11-18/` (retiradas del árbol; ver [CAPTURAS-RETIRADAS](CAPTURAS-RETIRADAS.md)), estado fila por fila en [CHECKLIST.md](pasada-android-2/CHECKLIST.md).

## Hallazgos que conviene arreglar primero
| Gravedad | Hallazgo | Origen |
|---|---|---|
| Alta | El botón Cancelar de los diálogos de confirmar/eliminar no tiene texto (`confirm-dialog.tsx:70`, `cancelLabel` sin valor por defecto). | F4-05, F5-11, F9-15 |
| Alta | Plantilla de invitación del Supabase real sin pegar (en local cae a la inglesa y no canjea). | F1-01 |
| Media | Sin servidor alcanzable, los formularios caen en «Fue un problema nuestro» y el vivo dice «En línea»: el aviso depende de `navigator.onLine`. | F6-08, F7-15 |
| Media | Guardar plantilla de bloque no avisa; el menú de cuenta queda abierto al navegar. | F9-07, F9-05 |
| Media | Objetivos táctiles chicos (mover bloque 21 px, «+ agregar después» 25 px, enlaces de `/personas` 23 px). | F9-11 |
| Media/Baja | Atrás con menús abiertos sale de la pantalla en vez de cerrar el menú; vista escenario del vivo (el 1.º atrás no hace nada). | F9-04, F9-12 |
| Baja | Se pierde lo escrito tras un `?error=`; selector de pedidos ofrece reuniones cerradas; «AHORA» partido a 375 px. | F6-03, F6-05, F7-14 |

## Lo que queda para el propietario
Ver [PARA-EL-PROPIETARIO.md](pasada-android-2/PARA-EL-PROPIETARIO.md): Spotify/YouTube (X1), TalkBack (S31), rotación y modo oscuro a mano, bloqueo de pantalla y cable, iPhone/Safari (E12), pegar la plantilla de invitación en producción y las decisiones de producto (sesión vencida, oferta repetida, aviso al descartar en «Mi cuenta»). Sin probar en F9: S6/S27 con admin, S7, S8, S9, S26.

## Estado del entorno
Todo apagado (servidor, Supabase, Colima, `adb reverse`). Teléfono restaurado (font_scale 1,08, rotación automática, modo noche automático). Nada se empujó: main va adelante de origin.
