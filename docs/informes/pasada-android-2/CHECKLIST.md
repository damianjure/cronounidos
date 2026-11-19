# Checklist de la pasada en el celular (plan 2)

Fuente: [PLAN-PASADA-ANDROID-2](../../PLAN-PASADA-ANDROID-2.md) §4 y las filas S1–S32 de la [auditoría de sensación nativa](../AUDITORIA-SENSACION-NATIVA-2026-11-18.md). **Regla de cierre:** una fila sin evidencia queda como «No se probó» (con motivo). Evidencia en `F<n>.md` y capturas junto a este archivo.

Estados: `No se probó` · `OK` · `Falla` · `No aplica`.

## Superficies del plan (§4)

| ID | Superficie | Cómo se dispara | Cuenta | Sesión | Estado | Evidencia |
|---|---|---|---|---|---|---|
| M1–M6 | Hojas/diálogos: DetailSheet (editor, puestos, personas), BlockPicker, TeamRequestForm (`/completar-perfil`, `/cuenta`), vista escenario del vivo | tocar actividad / puesto / «Agregar» / «Agregar aquí» / «Pedir sumarme» / «Escenario» | 3, 5, 1, 11, 6 | F7 | **M6 OK** (M1–M5 ver F1, F3, F4) | [F7-11](F7.md), capturas 543–544 |
| C1–C9 | AlertDialog (confirmar y cancelar): catálogos, contenidos, personas, personas/[id], notas/[id], por-aprobar, editor, cancelar reunión; C9 = confirmar tocado antes de hidratar, con red lenta | borrar / quitar / suspender / rechazar / publicar | 3, 8, 5, 1 | — | No se probó | — |
| R1–R2 | Diálogo con motivo (editor, review-panel) | acción con motivo | 3, 1 | — | No se probó | — |
| N1–N3 | `window.confirm` nativo (`meeting-editor.tsx:232`, `use-unsaved-changes.ts:38`, `person-create-panel.tsx:51`) y **gesto atrás de Android** | editar y volver | 3, 1 | — | No se probó | — |
| D1–D2 | `<details>`: menú del shell y «No puedo» | tocar | 6 | F2 | **D2 OK** (D1 No se probó) | [F2-07](F2.md), captura 392 |
| T1–T9 | Toasts Sonner: «Borrador creado», «Canción agregada» (canciones y repertorio), respuestas, letra copiada, guardar del editor, detail-panel, review-panel, **toast encima de un diálogo** | acción real | 3, 5, 6, 1 | F3, F5 | **T1, T2 (canciones y repertorio), «Letra copiada» y «Letra guardada» OK**; el resto No se probó | [F5-04/06/07/08](F5.md), capturas 491, 494, 496, 499 |
| K1–K12 | `?ok=`/`?error=` por familia de pantallas: un éxito real por familia; `?error=` en P0 y 3 errores reales en el teléfono (permiso, validación, sin red) | acción | varias | F5, F6 | **OK** (`ok`: canciones, catálogos, avisos `cambio`, notas `enviada`, pedidos `enviado`, ensayos `creado`, tareas; errores reales: validación, permiso, sin red —con falla F6-08— y `cerrada`) | [F6](F6.md), capturas 494, 502, 512, 514–515, 519–521, 524, 527 |
| A1–A9 | useActionState inline (clave, perfil, solicitudes, pedidos entre equipos, feedback, invitaciones, tarea, catálogo, ingreso): éxito y error | formulario | varias | F1, F6 | **A1–A3, A9 (F1) y tarea (A7, éxito y error) OK**; catálogo creado con éxito; feedback, invitaciones y pedidos entre equipos con `useActionState` No se probó | [F6-10/11](F6.md), capturas 526, 527; [F5-10](F5.md), 502 |
| G1–G4 | Globales: offline-banner (`adb reverse --remove-all`), live-message-banner (la Mac envía mientras el teléfono está en `/inicio`), loading-watchdog (red lenta), campana (cron corto) | ver columna | 6, 4, 5 | F2, F7 | **G1 OK con red real** (falla con solo cortar `adb reverse`, F7-15) · **G2 OK** · **G3 OK** · **G4 OK** | [F7-10, F7-15, F7-18, F7-22](F7.md), capturas 538, 550–551, 557, 563–568; [F2-12b/c](F2.md), capturas 414–417 |
| X1 | «Abrir en Spotify/YouTube» abre la app nativa y el gesto atrás vuelve a Crono | tocar | 6 | F5 | No se probó (queda para el propietario: necesita las apps con sesión) | [PARA-EL-PROPIETARIO](PARA-EL-PROPIETARIO.md) |

## Sensación nativa (S1–S32, etapa F9)

| ID | Superficie | Cómo se prueba | Esperado | Estado | Evidencia |
|---|---|---|---|---|---|
| S1 | Atrás con cambios sin guardar (editor) | editar un campo y usar el gesto atrás del sistema | pregunta antes de salir; no pierde cambios | No se probó | — |
| S2 | Atrás con AlertDialog abierto | abrir un confirmar y usar atrás | cierra el diálogo, no la pantalla | Falla | [F3-10](F3.md), 430 |
| S3 | Atrás con hoja de 2 niveles | abrir hoja → detalle → atrás ×2 | vuelve un nivel por vez | OK | [F3-02](F3.md), 419–421 |
| S4 | Arrastre de bloque, lista larga | arrastrar cerca del borde superior/inferior | sigue al dedo, sin saltos ni pull-to-refresh | OK | [F3-13](F3.md), 440–442 |
| S5 | Arrastre con teclado virtual abierto | enfocar campo y arrastrar | no rompe el layout | Falla | [F3-20](F3.md), 443 |
| S6 | Objetivos táctiles | tocar con el pulgar: barra inferior (separación 4 px; con rol admin a 375 px), pestañas, «Agregar aquí», enlaces de texto | acierta a la primera, sin tocar el vecino | No se probó | — |
| S7 | Estado apretado | mantener el dedo sobre tarjeta, fila y pestaña | hay feedback inmediato, sin destello gris | No se probó | — |
| S8 | ConfirmForm en red lenta (G4) | tocar «Quitar» antes de hidratar | el botón explica que está cargando | No se probó | — |
| S9 | Barra inferior y gestos | gesto Inicio y botones de 3 teclas | la barra no queda bajo el indicador | No se probó | — |
| S10 | Teclado virtual | enfocar campo del final | la barra del editor y el campo quedan visibles | No se probó | — |
| S11 | Rotación y modo oscuro del sistema | rotar y cambiar tema | sin saltos de layout | No se probó | — |
| S12 | Arranque en frío sin red / 3G | abrir PWA con red lenta | skeleton coherente, sin pantalla en blanco | OK (sin red real, PWA instalada; red lenta: G3) | [F7-27](F7.md), 576–578 |
| S13 | Deslizar para cerrar hoja | arrastrar hacia abajo la hoja móvil | (hoy no existe) anotar expectativa | No se probó | — |
| S14 | iPhone PWA standalone | abrir desde pantalla de inicio | safe-area correcta, cierre de hoja con ✕ visible | No se probó | — |
| S15 | Doble envío en los 9 formularios sin pending | tocar dos veces rápido «Aceptar/Rechazar» en responsible-proposals, invitation-offers, mi-área, confirmaciones | un solo envío y estado visible (hoy: sin feedback) | No se probó | — |
| S16 | Toast encima de hoja modal | guardar plantilla / pasar al directorio desde el detalle de actividad (celular) | el toast se ve; si no, anotar | No se probó | — |
| S17 | Toast vs. notch/barra | abrir PWA en iPhone y disparar un toast | no queda tapado por el estado ni por el header | No se probó | — |
| S18 | Atrás con ConfirmDialog/ReasonDialog | abrir «Borrar»/«Publicar» y usar atrás | cierra el diálogo, no la pantalla | Falla | [F3-10](F3.md), 430 |
| S19 | Atrás con BlockPicker, «Solicitar equipo» y escenario en vivo | abrir y usar atrás | idem | Falla en el escenario (F7-12); «Solicitar equipo» OK (F1-20); BlockPicker sin probar | [F7-12](F7.md), 545–546; [F1-20](F1.md), 476–477 |
| S20 | Atrás en `position-actions` | abrir la hoja de puesto y usar atrás | cierra la hoja | No se probó | — |
| S21 | Menú de cuenta tras navegar | abrir menú, tocar un enlace del panel | el menú se cierra al llegar | No se probó | — |
| S22 | Foco al volver en hojas anidadas (iPhone) | detalle → subnivel → atrás | no se abre el teclado solo | No se probó | — |
| S23 | Perfil/nueva reunión/feedback con datos escritos | escribir y usar atrás | decide si se aceptan avisos o no (hoy: se pierde) | No se probó | — |
| S24 | Splash oscuro | instalar la PWA con el sistema en oscuro y abrirla | sin destello crema (hoy: crema) | No se probó | — |
| S25 | Esqueleto del editor | abrir `cronograma/[id]` con red lenta | el esqueleto se parece al editor (hoy: lista) | No se probó | — |
| S26 | Pestaña vieja tras un deploy | dejar una pestaña abierta, desplegar y accionar | mensaje claro, no un error mudo | No se probó | — |
| S27 | Barra inferior con 5 ítems | rol admin a 375 px | no desborda ni queda ilegible | No se probó | — |
| S28 | Padding inferior en En vivo | scroll al final en iPhone | el último contenido no queda tapado por barra de acción + nav | No se probó | — |
| S29 | «+» «Agregar aquí» en ≤700 px | mirar su alineación y tocar | centrado y de 44 px | No se probó | — |
| S30 | Teclado en campos de búsqueda | enfocar búsqueda | tecla «Buscar» (hoy: Enter genérico) | No se probó | — |
| S31 | Reordenar sin arrastre | TalkBack: llegar a las flechas de mover | alcanzables por accesibilidad | No se probó | — |
| S32 | `.fold-form > summary` y enlaces de texto sueltos | medir con inspector de toque | ≥44 px | No se probó | — |

## Estado tras F1 (18/11/2026)

- **M5** (TeamRequestForm en `/completar-perfil`): probada en el teléfono; falla F1-02 (diálogo siempre visible). Falta `/cuenta`.
- **A9** (ingreso), **A1–A2** (clave y perfil), **A3** (solicitudes): probadas con éxito y error. Detalles en [F1.md](F1.md).
- **K** (`?error=`): `?error=solicitud` en `/pendiente` probado; `?error=enlace` visto en la invitación rota (F1-01).
- Sin probar de F1: oferta de equipo a cuenta existente, `/unirse`, `/confirmar-enlace` por enlace, sesión vencida, permiso del que invita.

**Criterio de recorte (F3–F6):** una instancia real por componente repetido (C, T, A, K); el resto se marca «Cubierto por emulación» con enlace al spec. Gesto atrás: un caso real; tamaños de toque por script; filas de iPhone (S14, S17, S22, S24) fuera de esta pasada.

## Estado tras F2 (18/11/2026)
- **Estados de asignación (imus, `/respuestas`)** — OK, 5 de 5 transiciones con captura: pendiente→confirmado (391), pendiente→«No puedo» con motivo (393) y sin motivo (394), pendiente→«Aún no lo sé» con nota del encargado (395), «Aún no lo sé»→confirmado (396) y confirmado→«No puedo» (397). Detalle en [F2.md](F2.md).
- **8 vistas con los 4 estados** — OK con rmus (398–405) y rprog (406–413); reportes da 404 para ambos (solo Admin, esperado; sin probar con Admin).
- **D2** — OK (392). **G4 campana** — OK: `send_assignment_reminders`, `dispatch_task_reminders` y `expire_operational_notices` llamadas a mano, sin duplicados en 2 pasadas más y scheduler real probado una vez con restauración comprobada.
- Sin probar de F2: reportes con Admin, feedback (job cada minuto), reunión cerrada hace 10 min.

## Estado tras F3, F4 y el resto de F1 (19/11/2026)
Detalle en [F3.md](F3.md), [F4.md](F4.md) y la segunda parte de [F1.md](F1.md); capturas `418`–`485`.
- **M1, M4, C7, R1, N1, T1, T6** (Responsable de Programa, una instancia real por componente): probados en [F3.md](F3.md); ver ahí cada fila y su estado.
- **M2, M3, N3, C3, C9, R2, por-aprobar, `/personas` como Integrante, botones `ghost`** (Admin): probados en [F4.md](F4.md). Hallazgos: F4-05 (etiqueta de cancelar en blanco), F4-06/F4-11 y F3-10 (atrás con diálogo abierto sale de la pantalla: confirma S2/S18 en un caso real), F4-07/F4-14 (`ghost` no se ve como botón).
- **S2 y S18** falla (F3-10); **S3** OK; **S4** OK; **S5** falla (F3-20, con teclado el asa solo cierra el teclado). **S19**: la hoja «Solicitar equipo» de `/cuenta` cierra con atrás y se queda en la pantalla (F1-20); el escenario del vivo y BlockPicker sin probar con atrás.
- **Respaldo local del editor:** aviso, restaurar, descartar, conflicto y barrido al salir verificados con copias plantadas; el ciclo «cerrar y volver» queda pendiente (F3-15).
- **F1 completo salvo la plantilla de producción:** oferta de equipo (aceptar y rechazar), permiso perdido de quien invita, `/unirse` y `/confirmar-enlace` de un solo uso, sesión vencida (falla baja F1-19), M5 en `/completar-perfil` y `/cuenta`, `/pendiente` suspendida y con solicitud ya enviada. F1-02, F1-04 y F1-06 resueltos.
- **Cubierto por emulación:** ninguno todavía; C1, C8 y M6 no se corrieron por spec ese día.
- Lo que necesita a la persona: [PARA-EL-PROPIETARIO.md](PARA-EL-PROPIETARIO.md).

## Estado tras F5 y F6 (19/11/2026)
Detalle en [F5.md](F5.md) y [F6.md](F6.md); capturas `486`–`529`.
- **F5 (Resp. Música y Resp. Programa):** `/canciones` página 2 y letra (ver, copiar, cargar), agregar canción (T2), repertorio (T2), un catálogo (crear y eliminar tipo) con **un solo C real** (F5-11) y contenidos. Falla F5-11 = F4-05 (cancelar sin texto). El ícono unificado `song-provider-icon` **no existe en `main`** (F5-14). X1 queda para el propietario.
- **F6:** un `?ok=` por familia (avisos, notas, pedidos, ensayos, tareas) y tres `?error=` reales: validación (nota en blanco), permiso (rol quitado con la pantalla abierta) y sin red (falla F6-08: «Fue un problema nuestro», sin aviso de conexión). `useActionState` de tareas en éxito y error. Reportes con Admin OK.
- **Cubierto por emulación:** ninguno todavía.
- **Sin probar:** feedback de F2 (el fixture no tiene participantes con cuenta en la reunión cerrada hace 10 min), «Quitar» del repertorio, segundo C en contenidos.

## Estado tras F7 (19/11/2026)
Detalle en [F7.md](F7.md); capturas `530`–`583`.
- **Vivo en dos clientes (teléfono + Mac):** iniciar, tomar el control, avanzar, mensaje a todos y cerrar se reflejan en el otro sin recargar (≤3 s mensajes y control, ≤10 s avance). **M6** (vista escenario) OK con falla de atrás (**S19**, F7-12) y rótulo partido (F7-14).
- **G1** OK con red real cortada (banner «Sin conexión», operaciones deshabilitadas); **falla** si solo se corta el servidor (F7-15, igual que F6-08). **G2** y **G3** OK.
- **Segundo plano:** cronómetro correcto tras HOME y tras cerrar Chrome; sesión conservada. **PWA:** instalada y abierta como app; arranque en frío sin red OK (**S12**).
- **Feedback (pendiente de F2):** solicitud creada a los 10 min del cierre y respondida (F7-29 a F7-31).
- **`/` anónimo** OK, con `/en-vivo` e `/inicio` redirigiendo al ingreso.
- **Cubierto por emulación:** ninguno todavía; C1, C8 por `confirm-delete.spec.ts`/`flows.spec.ts` siguen para la otra corrida.
- **No se hizo (propietario):** bloquear pantalla y desenchufar el cable, TalkBack, rotación (F8).
