# Revisión independiente de la auditoría UX — 6 de noviembre de 2026

Alcance y límites de ESTA revisión (honestidad primero):
- Leí: propuestas consolidadas, revisión local, cabecera y totales de la matriz, `git status/diff`, y el código de `pendiente/page.tsx`, `inicio/page.tsx`, `live-console.tsx`, `disponibilidad/page.tsx`, `lib/share.ts`.
- NO abrí visualmente las capturas ni los wireframes, NO recorrí la app en el navegador, NO leí otra vez la auditoría del 5/11 ni el inventario completo. Todo juicio sobre apariencia viene del texto de los informes previos, no de mi observación.
- Skills: no apliqué `impeccable` ni `dashboard-ux-ui-reviewer` en esta pasada; no hay recomendaciones derivadas de ellas.
- Entorno: Docker (contexto colima) con los 10 contenedores `cronounidos-ux-audit` arriba; la app responde en `127.0.0.1:3100` (HTTP 200, título «Agenda»). El informe previo decía que no respondía: hoy sí.

## 1. Lo verificado ahora

| Verificación | Resultado |
|---|---|
| Conteo de capturas | 128 `ux-*.png` (coincide). Además existe un directorio vacío-ish `.playwright-mcp/ux-responsable-extra-` (sin `.png`): ruido a limpiar, no cuenta. |
| Hashes | 116 distintos entre los 128 PNG: 12 copias exactas (grupos de 5, 6, 2, 2, 2). La matriz suma 110+3+6+2+1+6 = 128, coherente, pero ese «3 duplicados» solo es creíble porque los otros 9 duplicados ya están en pendiente/503. Recomiendo anotar los 12 explícitamente. |
| Pantallas únicas | Imposible deducirlo de hashes. Los 6 `ux-rol-colabora-*` (503) son idénticos: el rol Colabora tiene evidencia válida solo en las `ux-asignado-colabora-*`. |
| Prioridad 1 (cierre del vivo) | **Ya está implementada sin commitear** en `live-console.tsx` (`allDone`, título «Actividades finalizadas. Falta cerrar la reunión», botón primario de cierre) con test. |
| Prioridad 2 (motivo de excepción) | **Ya está implementada sin commitear** en `participantes/page.tsx` (campo antes del botón) con test. |
| Tests | `vitest` de `live-console-layout` y `participants-page`: 22/22 pasan. |
| «Nada pendiente · No hay más reuniones próximas» | Confirmado en `inicio/page.tsx:399-400` (texto fijo concatenado). |
| Cuenta pendiente | Confirmado el choque textual en `pendiente/page.tsx:62-70`, pero ver §2. |
| «Pedir vínculo» | Confirmado: abre `wa.me` con texto prellenado, **sin destinatario**; la persona elige a quién escribir. |

## 2. Hallazgos confirmados / corregidos

1. **Cierre del vivo — confirmo el problema, y la implementación en curso tiene fallos (hipótesis a reproducir):**
   - `allDone` exige `blocks.every(status === "finished")`; el modelo solo tiene pending/running/finished, así que es correcto hoy, pero depende de que no se agreguen estados (p. ej. omitida).
   - Con `allDone` y `canOperate` sin `canLead`, el título dice «Falta cerrar la reunión» pero la persona no ve ninguna acción (el test solo comprueba que no aparezca el botón). Para un operador sin liderazgo el mensaje es un callejón sin salida: debería decir «Pide a un líder que cierre».
   - El texto dentro del cierre sigue diciendo «Las actividades aún pendientes quedarán sin ejecutar», falso cuando todo terminó.
   - `<summary className="button button-primary">` dentro de `<details>`: funciona, pero no hay prueba de foco/teclado ni de lector.
2. **Motivo de excepción:** confirmado y ya corregido en el árbol. Falta decidir si el campo debe seguir siendo un `input` suelto sin vínculo visible con la persona seleccionada; el cambio solo reordena.
3. **Cuenta pendiente — rechazo la propuesta tal como está escrita.** El mensaje «Todavía no podemos enviar tu solicitud» solo se renderiza si `accessRequestOrgSlug()` es null o `?error=configuracion`: es un estado de configuración, no el flujo normal. La captura `ux-confirmada-pendiente-personas.png` probablemente corresponde a la instancia local sin esa variable. Rediseñar copy por esa captura sería arreglar un artefacto del entorno. Acción correcta: confirmar que producción tiene la variable y, a lo sumo, cambiar «él puede invitarte» (género asumido) por «puede invitarte».
4. **Inicio «Nada pendiente»:** confirmado en código; arreglo trivial (una sola frase: «No hay más reuniones próximas» cuando hay áreas pendientes).
5. **Disponibilidad sin vínculo:** la propuesta pedía «comprobar qué hace Pedir vínculo». Respondido: abre WhatsApp sin destinatario. El problema real es que la persona no sabe a quién enviarlo, y que es un enlace externo a WhatsApp (cuidado con la regla «no implementar WhatsApp en el MVP»: ya existe como enlace de compartir, pero no ampliar).
6. **Admin, tipos/plantillas, repertorio móvil, reportes móviles:** son observaciones visuales sin reproducción. Las trato como *problema observado en captura*, no confirmado.

## 3. Propuestas que modificaría o descartaría

- **Descartar** la reescritura del estado de cuenta pendiente (§2.3) hasta confirmar la configuración de producción.
- **Modificar** prioridad 4 (puestos de reunión cerrada): el wireframe sugiere editar borrador; en una reunión cerrada la guía debe ser solo lectura. Ya admitido en el documento; no usar la lámina.
- **Modificar** Feedback: mantener que tras enviar no se ve el comentario. Cualquier lámina que lo muestre es incorrecta.
- **Bajar prioridad** de «Tipos y plantillas» y «Repertorio bloqueado»: cosméticas, sin impacto en tareas críticas.
- **Subir prioridad**: textos que contradicen estado (cierre, Inicio) y el callejón sin salida del §2.1.

## 4. Lo que falta en la auditoría

- Estados de error de persistencia y rollback del drag-and-drop (criterio explícito de AGENTS.md): sin evidencia.
- Teclado completo y alternativa accesible del timeline; solo hay muestreo de Tab.
- Contraste en ambos temas: 39 tests de tokens y 12 controles muestreados no prueban estados de foco, deshabilitados ni superficies compuestas.
- Cobertura (rojo/amarillo/verde con críticos): solo hay un caso (1 de 2, 50 %). Faltan ≥90 % con y sin crítico, y sin posiciones (gris).
- Privacidad: ninguna prueba de que invitado/anon no ve notas, borradores ni texto privado de feedback.
- Separación publicado/borrador desde la vista de invitado.
- Roles: solo-lectura/consulta con una captura cada uno; Multimedia con usuario propio (solo administrador y fixture ajustado).
- Notificación de reemplazo y entrega de correo: no probadas.

## 5. Prioridades

| # | Cambio | Estado de evidencia |
|---|---|---|
| 1 | Cierre del vivo: mensaje para no-líder y copia de «actividades pendientes» | Hipótesis a reproducir (código leído, no ejecutado en navegador) |
| 2 | Pruebas de foco/teclado del botón de cierre y del formulario de participantes | Pendiente; propuesta ya implementada sin commitear |
| 3 | Inicio: frase única «No hay más reuniones próximas» | Confirmado en código |
| 4 | Pedir vínculo: indicar a quién escribir | Confirmado en código |
| 5 | Género en «él puede invitarte» (pendiente) | Confirmado en código |
| 6 | Cuenta pendiente: verificar variable en producción | Hipótesis |
| 7 | Admin por tareas, repertorio/reportes móvil, plantillas compactas | Observado en captura; propuesta visual sin implementar |
| 8 | Pruebas de persistencia, contraste completo, privacidad anon | Sin evidencia |

## 6. Wireframes

No generé imágenes nuevas. Dos bocetos de texto para las correcciones importantes:

Cierre del vivo, antes → después (usuario sin liderazgo):

```
ANTES  [Actividades finalizadas. Falta cerrar la reunión]   (sin acción)
DESPUÉS [Actividades finalizadas]  "Un líder debe cerrar la reunión."
        Líder: [ Cerrar reunión ]  → confirmación (sin «pendientes»)
```

Disponibilidad sin vínculo:

```
ANTES  [Pedir vínculo]
DESPUÉS Tu cuenta aún no está vinculada a una persona.
        [Pedir vínculo por WhatsApp]  "Elegí a un líder o admin."
```

## Adenda — verificación con app, capturas y escáner (06/11/2026)

Alcance real de esta adenda: `impeccable context` cargado (PRODUCT.md leído; DESIGN.md no releído); tres capturas abiertas y vistas; app local en `127.0.0.1:3100` recorrida con la cuenta ficticia de responsable; `accessibility-scan` sobre tres rutas públicas; `impeccable detect` por regex. **No se ejecutó la crítica completa de `impeccable` (dos sub-agentes más detector en navegador).**

Acceso a la app: no se tocó el código de autenticación. En la base local de auditoría (solo ese contenedor) se asignó una contraseña temporal a `rol-admin` y `rol-responsable` (cuentas ficticias `.invalid`); la contraseña no está en el repositorio. Con esas cuentas solo se navegó `/disponibilidad` y `/calendario`.

### Correcciones a esta revisión
- **Calendario: mi hipótesis estaba equivocada en parte.** La captura `ux-publicada-responsable-calendario.png` muestra el título cortado con puntos suspensivos («Encuentr…», «Sin puest…»), no partido letra a letra. El wireframe 2, «antes», dibujó cortes por sílaba: es incorrecto. El problema observable es truncamiento; `overflow-wrap:anywhere` no está demostrado como causa. En la comprobación en vivo `.calendar-meeting` no apareció en el DOM (no se pudo repetir la medición). La captura sí muestra una leyenda escrita de cobertura y «Sin puest…» dentro de la celda, así que el color no es la única señal.
- **El detalle del día está bajo la grilla** (confirmado en captura, escritorio): día 6 seleccionado, «No hay reuniones este día» abajo, mientras la reunión está el día 8.

### Confirmado en la app o en captura
- **Disponibilidad sin vínculo (confirmado en la app, viewport 575 px, tema oscuro):** «Pedir vínculo» se renderiza como texto plano. El `<a class="button">` tiene fondo y borde transparentes: no parece un botón. El título casi toca el aviso. El aviso usa el tinte verde de éxito para un estado bloqueante (captura de escritorio, tema claro). Esto es más grave que lo que decía el informe: el problema no es solo «a quién escribir», sino que la acción no se reconoce como acción.
- **En vivo, captura `ux-vivo-todas-finalizadas.png` (estado anterior al cambio sin commitear):** «En espera entre actividades», «Iniciar siguiente actividad» con borde punteado que parece deshabilitado y cierre oculto tras «···». Confirma el problema original; no valida la implementación nueva.
- El indicador de desarrollo de Next («N», «1 Issue») se superpone con «Ver agenda pública» en la barra lateral: es de desarrollo, no un defecto de producto.

### Escáner de accesibilidad (`@accesslint/cli`, solo rutas públicas)
| Ruta | Resultado |
|---|---|
| `/` | 0 violaciones |
| `/ingresar`, `/registro` | 1 grave en cada una: `labels-and-names/label-content-mismatch` (WCAG 2.5.3, A) en `header > a[href="/"]`. El nombre accesible «Crono US · agenda pública» no contiene el texto visible «Crono US Unidos para Servir» |

Las pantallas internas **no** se escanearon: el escáner usa su propio Chrome, sin la sesión. Una pasada limpia en `/` no certifica nada fuera de esa ruta.

### Detector de `impeccable` (solo regex sobre tres archivos)
4 hallazgos `side-tab` (borde lateral grueso) en `src/app/globals.css` líneas 1299, 2939, 3517 y 3465. El propio detector avisa que las reglas de contraste y texto pequeño no corrieron y que es un recuento por defecto, no una pasada limpia. Los bordes laterales pueden ser deliberados (banda de cobertura); no se evaluó si lo son.

### Prioridades actualizadas
1. Disponibilidad: dar apariencia de botón a «Pedir vínculo» y separar el título del aviso (confirmado en app).
2. Logo del encabezado: incluir el texto visible en el nombre accesible (confirmado por escáner).
3. Cierre del vivo, sin líder y texto de confirmación (hipótesis a reproducir en la app con la implementación nueva).
4. Calendario: truncamiento y detalle bajo la grilla (observado en captura).

## Adenda 2 — cierre de lo pendiente (06/11/2026)

### Cierre del vivo, renderizado (verificado)
Se renderizó el componente actual con el CSS real de la app (HTML estático sobre `layout.css`, tema claro, ancho ~400 px; no es la app con sesión ni datos reales). El archivo temporal de prueba se eliminó.
- **Líder:** botón primario verde «Cerrar reunión» con flecha pegada al texto (164×51 px). Mi hipótesis anterior —flecha en el borde y texto descentrado— **era incorrecta**: el botón se lee bien y la flecha funciona como indicador de despliegue. Retiro ese hallazgo.
- **Sin liderazgo (confirmado):** el título dice «Actividades finalizadas. Falta cerrar la reunión» y la única acción visible es el menú «···». Es un callejón sin salida. Sigue vigente.
- Aparece una franja verde vacía sobre los botones; con datos simulados no se puede distinguir si es el panel de control sin cargar o un defecto. **No se concluye nada.**

### Escáner de pantallas internas — resultado débil
- Mis comprobaciones estructurales con la sesión (Inicio, Cronograma, Calendario, Personas, Confirmaciones, Repertorio, ancho 575 px) no encontraron controles sin nombre, campos sin etiqueta ni objetivos menores de 40 px. **Pero** la primera ronda se midió antes de que la página terminara de pintar (el enlace «Pedir vínculo» midió 0×0 y luego 128×51), así que repetí con espera. Todas las páginas devolvieron exactamente 12 elementos interactivos visibles, lo que sugiere que mido sobre todo el marco (cabecera y barra inferior). **No certifico el contenido de esas pantallas.**
- El escáner `accesslint` no pudo usar la sesión. Una inyección de `axe-core` desde un CDN en la página autenticada fue bloqueada por el entorno y no se repitió por otra vía.
- Sin escanear: Participantes, En vivo con datos, Administración, Feedback, Material.

### Detector de `impeccable` en navegador
`impeccable detect` sobre `/` y `/ingresar` (URL, sin sesión): 0 hallazgos. Sigue sin cubrir las pantallas internas.

### Crítica de diseño (Assessment A)
Lanzada como sub-agente aislado; su síntesis se agrega cuando termine. Assessment B corrió en este mismo contexto y solo sobre páginas públicas y archivos por regex: **ejecución degradada**.

### Limpieza
Servidor estático temporal detenido y archivos temporales eliminados. Las dos cuentas ficticias de la base local conservan la contraseña temporal; no se tocó nada fuera de esa base.

## Adenda 3 — crítica de diseño (Assessment A, sub-agente) y su contraste

Origen: sub-agente aislado de solo lectura. Leyó PRODUCT.md, DESIGN.md, partes de `live-console.tsx`, `participantes/page.tsx`, `disponibilidad/page.tsx` y `calendar-month.tsx`, y vio dos capturas. No ejecutó la app. Lo que sigue son sus juicios, contrastados por mí solo donde se indica. Assessment B (detector) corrió inline y solo sobre rutas públicas: la crítica es una **ejecución degradada** y no sustituye una pasada con sesión.

**Puntuación Nielsen (juicio del sub-agente, no medición):** 27/40. Visibilidad 3, mundo real 3, control 3, consistencia 2, prevención 3, reconocimiento 3, flexibilidad 2, minimalismo 2, errores 3, ayuda 3. Carga cognitiva: fallan 4 de 8 ítems.

**Hallazgos y estado:**
| # | Hallazgo | Estado |
|---|---|---|
| 1 | `.button` sin variante tiene fondo y borde transparentes (`globals.css:162-172`), así que un `<a class="button">` se ve como texto. No es solo «Pedir vínculo». | Causa **verificada por mí** en el CSS. Uso de `className="button"` sin variante, encontrado por búsqueda: `disponibilidad/page.tsx:145`, `participantes/page.tsx:287`, `cronograma/page.tsx:281`, `pendiente/page.tsx:137`, `access-denied.tsx:16`, `feedback-form.tsx:63` (envío de feedback), y dos `<span>` en `cobertura`. Solo «Pedir vínculo» está visto renderizado; los demás son **hipótesis a reproducir** (pueden tener estilo por contexto). |
| 2 | El aviso de disponibilidad usa `.notice` con tinte verde; un estado bloqueante se lee como éxito. | Observado en captura y app. |
| 3 | Cierre del vivo en `allDone`: el cierre existe dos veces (`live-console.tsx` ~1034-1060 y 1063-1089). Son 4 pasos (abrir, leer, casilla, botón «definitivamente»). | Hipótesis por código. |
| 4 | Calendario: título truncado, leyenda de cuatro umbrales con celdas casi vacías, selector «Día seleccionado» que duplica la grilla, y «Próximas tres reuniones» repite «Sin tipo · Sin puestos requeridos». | Observado en captura. |
| 5 | Participantes: cinco campos y un formulario de grupo en un panel; persona y grupo son excluyentes pero se presentan como dos selects. | Hipótesis por código. |

**Corrección a mi hallazgo de «callejón sin salida»:** existe una nota para quien no es líder («Solo el Responsable de Programa o un administrador puede cerrar la reunión», `live-console.tsx` ~1028-1033), pero está dentro del panel plegado de «Más acciones». En mi render estático no la vi porque estaba plegada. El problema queda así: el título dice «Falta cerrar la reunión» sin decir quién debe hacerlo y la explicación está oculta. Es menos grave que «sin ninguna acción».

**Preguntas de diseño que deja el sub-agente (sin decidir):** ¿por qué cerrar, que es irreversible y esperado, pide más fricción que iniciar?; ¿convendría que `.button` fuera un botón con superficie por defecto y la versión sin superficie una variante explícita?

**Fortalezas señaladas:** estados con texto además de color (leyenda del calendario con palabras), errores específicos en Participantes con ruta de recuperación, y la nota explicativa al no-líder.

## Adenda 4 — escaneo de pantallas internas con sesión (06/11/2026)

Método: Chrome de depuración (`@accesslint/chrome`), sesión iniciada con la cuenta ficticia de responsable mediante un script temporal (`puppeteer-core`, eliminado), y `@accesslint/cli` 0.13.0 contra cada ruta, escritorio. Se comprobó que las rutas cargan autenticadas (título de página propio y 16-47 elementos interactivos visibles, no 12).

| Ruta | Violaciones |
|---|---|
| `/inicio`, `/cronograma`, `/personas`, `/confirmaciones`, `/repertorio`, `/disponibilidad`, `/configuracion`, `/mi-area`, `/pedidos`, `/feedback`, `/cobertura` | 0 |
| `/calendario` | 1 grave: `label-content-mismatch` (WCAG 2.5.3, A) en `nav[aria-label="Cambiar mes"]`: el enlace «Hoy» tiene `aria-label="Mes actual"`, que no contiene el texto visible |

Límites: solo cuenta de responsable; solo escritorio; reglas automáticas, que no sustituyen teclado, lector de pantalla ni contraste compuesto; sin Participantes ni En vivo con datos, Administración (requiere otra cuenta), Material y Feedback con datos. Esto sustituye la comprobación estructural débil de la adenda 2.
