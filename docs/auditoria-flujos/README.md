# Flujos de usabilidad y funciones por rol — 03/12/2026

Auditoría de solo lectura: **no se cambió código**. Pedido: cómo se carga un programa, una persona, la música y los materiales; cómo se elige gente y música; qué ve y hace cada rol; el vivo; bucles, callejones sin salida y confirmaciones.

## Cómo se obtuvo la evidencia

- **Pantalla (P):** app local (rama `feat/jerarquia-piloto`, árbol con cambios sin commit), organización ficticia «Iglesia Demo Pasada», Chrome a 390 px. 32 rutas × 8 roles, y el vivo iniciado y cerrado sobre «Domingo completo».
- **Código (C):** leído, no ejecutado.
- **No se probó:** enviar los formularios de alta (reunión, persona, canción, material, asignación), invitaciones por correo/enlace/QR, aceptar una cesión del vivo, suplente, interrupción, modo sin conexión, avisos push, escritorio y modo oscuro. La base local tenía una migración sin aplicar (`20261222100200`, recordatorio de letras): `20261222100100` falla porque su tabla ya existe.

## 1. Rutas de carga

### Programa nuevo (Coordinación, Admin; Responsable de equipo solo «reunión de mi equipo») — C + P
1. Cronograma o Inicio → «Crear reunión» (`/cronograma/nueva`).
2. Tres preguntas: desde dónde, cuándo, qué equipos → «Crear borrador».
3. Editor (`/cronograma/:id`): agregar actividades; guarda solo.
4. Pestaña Personas: asignar por puesto.
5. «Publicar» → siempre confirma, con tabla de cambios si ya estaba publicada.
6. «Compartir» (PDF/WhatsApp).

**Bien:** el aviso de posible duplicado, la confirmación de publicar y el autoguardado.
**Mejorar:** después de publicar solo aparece un aviso breve; no ofrece el paso siguiente (completar personas / compartir). H4.

### Alta de una persona — C
Hay cuatro entradas: (1) Personas → «Agregar persona» (ficha, equipos, invitación opcional); (2) invitar por correo; (3) enlace o QR de un solo uso desde Equipo; (4) la persona se registra en `/registro` → «Pendiente» → Admin la aprueba en «Por aprobar».
**Bien:** detecta duplicados en el directorio y evita crear dos veces si falla el acceso.
**Mejorar:** cuatro caminos sin una guía de cuál usar; H6 (manda a un lugar que no existe).

### Música — C + P
- Biblioteca: Recursos → Canciones → «+ Agregar» (Coordinación, Admin, Música).
- Por reunión: Repertorio (`/repertorio/:id`) → buscar → «Agregar esta», o «¿No está? Cargarla nueva» → «Cargar y agregar».
- Equipo del día (quiénes y quién lidera) → guardar.
- Compartir el repertorio para que lo vean los otros equipos. Al empezar el vivo queda bloqueado.

**Bien:** cargar desde la reunión sin ir a la biblioteca; quitar canción confirma.
**Mejorar:** son dos pasos de guardado distintos (equipo del día y compartir); conviene mostrarlos como lista de pendientes. H1, H8.

### Materiales — C + P
Multimedia no «carga» una biblioteca: **recibe** por bloque lo que mandan los equipos (`/material/:id`), agrega enlaces (Canva, Drive) y marca «preparado». Si algo cambia vuelve a «Nuevo» y avisa. Los archivos privados viven aparte, en Recursos → Contenidos (solo quien coordina).
**Bien:** estados Nuevo / En preparación / preparado claros.
**Mejorar:** «Materiales», «Material» y «Contenidos» son tres cosas con nombres casi iguales. Quitar un enlace no confirma (H5).

### Elegir la gente — C + P
Reunión → Personas: por equipo, puesto → «Asignar» / «Reemplazar»; resumen de confirmados arriba. La persona responde desde Inicio («Confirmar» / «No puedo»), Avisos o su tarjeta «Te toca».
**Bien:** responder es 1 toque desde Inicio.
**Mejorar:** la pantalla Personas mide 8.760 px a 390 px para el Responsable de Música. H9.

## 2. Qué ve cada rol — P

«sí» abre; «no» = 404 o «No tenés acceso».

| Pantalla | Admin | Coordinador | Resp. Música | Integr. Música | Resp. Multimedia | Integr. Programa | Pastor |
|---|---|---|---|---|---|---|---|
| Barra (3.º lugar) | Crono | Crono | Equipo | Mi servicio | Equipo | Mi servicio | Pedidos |
| Nueva reunión | sí | sí | sí (de equipo) | no | sí (de equipo) | sí | no |
| Editar programa | sí | sí | no | no | no | sí (sin publicar) | no |
| Ver programa | sí | sí | sí | sí | sí | sí | sí |
| Personas de la reunión | sí | sí | sí | no | sí | sí | no |
| Repertorio | sí | sí | sí | sí (puede editar) | sí | sí | no |
| Material | sí | sí | sí | no | sí | sí | no |
| Recursos → Canciones | sí | sí | sí | sí | **no** (H1) | sí | no |
| Cobertura | sí | sí | sí | no | sí | sí | no |
| Reportes / Iglesia | sí | no | no | no | no | no | no |
| Historial | sí | sí | sí | no | sí | no | no |

Una cuenta aprobada sin datos ni equipo va siempre a «Completá tus datos»; no es un bucle.

## 3. En vivo (programa en ejecución) — P

| Rol | Antes y durante |
|---|---|
| Admin | Inicia (con confirmación y suplente opcional), «Siguiente», «Soltar el control»; en «Más acciones»: mensaje, indicación, ceder, interrumpir, finalizar sin avanzar, sincronizar, cerrar |
| Coordinador (no inició) | Ve quién controla; «Tomar el control» (confirma) e «Interrumpir jornada» |
| Integrante de Programa con facultad de vivo, sin confirmar | Solo mira, y se le explica cuándo podría tomarlo |
| Resp. Música, Integrantes, Resp. Multimedia, Pastor | «Solo ver»: ahora, sigue, después, vista escenario, planificado vs. real. En la reunión → En vivo: «Abrir en vivo» y «Enviar una observación» |

**Bien:** el cierre explica consecuencias, pide casilla y botón aparte; tomar el control confirma; quien mira sabe quién controla.
**Mejorar:** H2, H3.

## 4. Hallazgos

Gravedad: **A** bloquea o puede romper algo real · **B** confunde · **C** pulido.

| # | G | Qué pasa | Evidencia | Propuesta |
|---|---|---|---|---|
| H1 | A | El Responsable de Multimedia no puede abrir la biblioteca, y el mensaje dice que es para «responsables de equipo» | P `evidencia/h1-*`; C `songs-library.tsx:54-60,154` (pide `read_content` sin equipo) | Decidir: o puede (arreglar permiso) o no (arreglar texto) |
| H2 | A | Se puede iniciar el vivo de una reunión de otro día (se probó 3 días antes). La confirmación no lo avisa; recién después aparece «Programada para otro día». No hay vuelta atrás: solo cerrar, que es irreversible | P `evidencia/h2-*`, `vivo-en-curso-control.png` | Si la fecha no es hoy, decirlo en la confirmación con la fecha |
| H3 | B | «Antes de empezar: 1 no disponible · 15 sin responder» no aparece en la confirmación final; «Más acciones» junta cerrar con acciones de rutina | P | Repetir el resumen al confirmar; separar «Cerrar reunión» |
| H4 | B | Coordinador: «Nueva reunión» abre primero «Reunión de mi equipo» (de Programa) y la reunión general queda debajo, en una página de 2.611 px con dos botones de crear | P `evidencia/h4-*`; C `cronograma/nueva/page.tsx` | Elegir primero el tipo, o poner la general arriba |
| H5 | B | Acciones sin confirmación: quitar participante, quitar enlace, suspender acceso, revocar permiso, quitar de la tarea, quitar como Responsable en Equipo (en Personas la misma acción **sí** confirma). «Eliminar tarea» pide motivo pero no confirma | C `personas-participants.tsx:135`, `repertorio/[id]/page.tsx:663`, `access-block.tsx:247,331`, `mi-area/page.tsx:521,676`, `mi-area/equipo/page.tsx:464` vs `responsible-control.tsx:32` | Confirmar suspender y quitar Responsable; deshacer para lo demás |
| H6 | B | Al guardar una persona sin invitar: «Falta invitarla: hacelo desde Accesos». No existe ninguna sección «Accesos» (callejón sin salida) | C `personas/create-actions.ts:130,144`; resultado en `person-create-panel.tsx:219-240` | Nombrar el lugar real y enlazarlo |
| H7 | C | Integrante de Programa: dos avisos sobre publicar y un botón «Publicar» que no puede usar, antes del contenido | P `evidencia/h7-*` | Ocultar el botón y dejar una línea |
| H8 | C | Repertorio abre por «Equipo del día» con todas las personas; las canciones quedan abajo | P `evidencia/repertorio-integrante-musica.png` | Canciones primero; equipo plegado |
| H9 | C | Pantallas muy largas: Personas 8.760 px, Equipo 4.600–6.000 px, Recursos 4.684 px | P | Ya está en `docs/auditoria-pantallas/` |
| H10 | C | «Completá tus datos» dice «Tu cuenta ya está aprobada» y debajo «La ve solo Admin, que revisa tu cuenta» | P; C `completar-perfil/page.tsx:63`, `profile-form.tsx:32` | Texto distinto según el estado |

No se encontraron bucles de navegación en las rutas recorridas.

**Actualización 03/12/2026:** H1 y H2 corregidos; la migración de H1 ya está en el Supabase real, las pantallas todavía sin publicar.

## 5. ¿Se puede simplificar? ¿Queda corto?

No queda corto: las funciones están. El costo está en encontrarlas. Orden sugerido: H1 y H2 (riesgo real) → H6, H5 → H4 → un «paso siguiente» después de publicar y de compartir repertorio. Antes de rediseñar más, hacer la prueba de 5 tareas con personas (`docs/producto/PRUEBA-USABILIDAD-5-TAREAS.md`).
