# Plan de recorrido de pantallas, modales y avisos

Objetivo: ver cada pantalla una sola vez, agrupadas por relevancia, para poder decir «cambiá X en el grupo A» y que el cambio se revise de una vez.
Inventario: 60 rutas (`page.tsx`), 21 componentes con modales u hojas, 2 mecanismos de aviso. Tras fusionar variantes de rol quedan **~35 pantallas únicas**.

## 1. Reglas para no repetir páginas

1. **Una pantalla = ruta + diseño distinto.** Si dos roles ven la misma ruta con el mismo diseño, se mira una vez con el rol que muestra más cosas (superconjunto).
2. **Se repite solo si el diseño cambia:** editor contra solo lectura, con o sin botones de gestión, vista de equipo contra vista global.
3. **Cinco lentes de rol** (ver `docs/ROLES-V2.md`): Administración, Responsable de Programa, Responsable o Integrante de equipo (se usa Multimedia como ejemplo), Pastor y Público.
4. **Estados por pantalla:** lleno (siempre), vacío, error y cargando solo en los grupos A y B.
5. **Tema y ancho:** oscuro a 390 px para todas; claro para A y B; escritorio solo para A y el editor.
6. **Familias:** `cronograma/[id]/*` son 9 pestañas de una misma reunión y se recorren como una sola pantalla con sus pestañas.

## 2. Grupos por relevancia

### A · Núcleo diario (se usa todos los días)

| ID | Ruta | Lente mínima | Estados | Modales / avisos que contiene |
| --- | --- | --- | --- | --- |
| A1 | `inicio` | Equipo + Programa | lleno, vacío, cargando | ninguno (formularios en línea) |
| A2 | `cronograma` (lista) | Programa | lleno, vacío, filtros | menú de acciones (desplegable, no modal) |
| A3 | `cronograma/[id]/ver` | Equipo | lleno | diálogo + hoja de detalle |
| A4 | `mi-area` (+ `mi-area/equipo`) | Equipo | lleno, vacío | ninguno detectado |
| A5 | `calendario` | Programa | lleno | ninguno detectado |
| A6 | `en-vivo/[id]` | Programa + solo ver | ahora, demora, sin controlador | diálogo de la consola en vivo |
| A7 | `mas` | Equipo | lleno | — |

### B · Trabajo frecuente

| ID | Ruta | Lente mínima | Modales / avisos |
| --- | --- | --- | --- |
| B1 | `cronograma/[id]` (editor) y `nueva` | Programa | diálogos, hoja de detalle, avisos (toast + flash) |
| B2 | `cronograma/[id]/*` (pestañas: puestos, participantes, participación, equipos, observación, resumen, compartir) | Programa | `puestos`: diálogo + hoja + menú; `participantes`: menú |
| B3 | `confirmaciones` | Equipo | menú (sin modal detectado) |
| B4 | `disponibilidad` (+ `/equipo`) | Integrante y Responsable | avisos (toast + flash) |
| B5 | `personas` y `administracion/personas` (misma lista, distinta gestión) | Programa y Administración | `personas`: diálogo + hoja (agregar miembros, crear persona) |
| B6 | `pedidos` | Responsable | ninguno detectado |
| B7 | `avisos` y `notas` (+ `notas/[id]`) | Equipo | — |
| B8 | `ensayos` (+ `[id]`, `nuevo`) | Responsable | — |
| B9 | `cobertura` (+ `/personas`) | Programa | — |

### C · Multimedia y contenido

| ID | Ruta | Lente mínima | Avisos / modales |
| --- | --- | --- | --- |
| C1 | `canciones` | Equipo (Música) | toast + flash |
| C2 | `repertorio` (+ `[id]`) | Equipo (Música) | `[id]`: toast + flash |
| C3 | `material/[id]` | Equipo (Multimedia) | toast |
| C4 | `cronograma/catalogos` y `cronograma/contenidos` | Programa | menú en `catalogos` |

### D · Configuración y gestión

| ID | Ruta | Lente mínima |
| --- | --- | --- |
| D1 | `configuracion` | Cualquiera |
| D2 | `administracion` (inicio) | Administración |
| D3 | `administracion/personas/[userId]` | Administración |
| D4 | `administracion/historial`, `reportes`, `diagnostico` | Administración |
| D5 | `feedback` y `feedback/admin` | Equipo y Administración |

### E · Cuenta, acceso y públicas

| ID | Ruta | Nota |
| --- | --- | --- |
| E1 | `ingresar`, `registro`, `unirse`, `pendiente`, `completar-perfil` | Entrada; se ven una vez, sin sesión. `completar-perfil` tiene un diálogo |
| E2 | `recuperar`, `actualizar-clave`, `cambiar-clave`, `confirmar-enlace`, `salida` | Flujos cortos |
| E3 | `reuniones/[id]` y `page.tsx` (raíz) | Público (anónimo) |
| — | `demo/*` (3 rutas) | Fuera de recorrido: son internas |

## 3. Modales, hojas y avisos (se miran aparte, una vez cada uno)

| Familia | Componentes | Qué mirar |
| --- | --- | --- |
| Confirmación y motivo | `confirm-dialog`, `reason-dialog`, `confirm-form`, `cancel-meeting-form`, `delete-block-dialog` | Mismo radio, velo, botones y orden de acciones |
| Hojas de detalle | `detail-sheet`, `detail-panel`, `editor-detail`, `block-picker` | Cabecera, scroll, cierre |
| Formularios en panel | `add-members`, `person-create-panel`, `team-request-form`, `position-actions` | Etiquetas, errores, foco |
| En vivo e impresión | `live-console`, `print-sheet` | Lectura a distancia |
| Avisos | Un solo `Toaster` global (arriba al centro, 8 s) con dos entradas: `toast.*` en acciones de cliente y `FlashToast` tras una redirección | Posición, duración, que error y éxito se distingan sin color. En el código hay 5 `toast.success`, 1 `toast.error` y 4 `FlashToast`, contra 52 avisos de error en línea (`notice error`): casi todos los errores son en línea, no toasts |
| Banner sin conexión | `offline-banner` | Contraste |

## 4. Cómo se usa para cambiar cosas

- Se elige un grupo: «escala y ritmo en A y B», «modales en la sección 3», «configuración en D».
- Cada ID es una unidad de revisión y de captura: `A3-oscuro-390`, `B1-claro-390`.
- Orden propuesto: **A → modales y avisos → B → C → D → E.** Es decir, primero lo que más se ve y lo que más se repite.

## 5. Verificado

**Usuarios semilla por lente** (según los permisos en la base local, no por el nombre):

| Lente | Usuario | Evidencia |
| --- | --- | --- |
| Administración | Laura Méndez (también «Admin E2E ficticio») | `administer` global |
| Responsable de Programa | Gustavo Ledesma, Martín Giménez | plan, publish y asignar global; Martín también en Programa |
| Integrante de Programa | Sofía Navarro | `plan` y `edit_schedule` global |
| Integrante de Programa con vivo | Diego Paredes, Valeria Ortiz | además `operate_live` |
| Responsable de equipo | Andrés Molina (Multimedia), Carla Domínguez (Música), Pablo Ferreyra (Sonido), Facundo Ríos (Sonido Stream), Lucía Herrera (Transmisión) | asignar, confirmar y editar funciones en su equipo |
| Integrante con facultades | Julieta Romero (Música) | solo asignar y confirmar |
| Integrante sin facultades | Tomás Benítez y otras | solo `read_agenda` |
| Pastor | Elena Ruiz, Ricardo Sosa | acceso de Pastor |
| Público | sin sesión | — |
| Cuentas sin datos | Invitada Uno Pasada, Nuria Pasada Nueva | candidatas a estados vacíos |

**Modales y avisos por pantalla:** ahora salen de rastrear los imports de cada `page.tsx` (ver tablas). Las pantallas sin modal detectado pueden tener un diálogo que se abre por otra vía; se confirma al recorrerlas.

## 6. Estados abiertos: cómo se resuelve cada uno

| Estado | Qué existe en el código | Cómo se captura | Cuándo |
| --- | --- | --- | --- |
| Vacío | 25 páginas con texto de vacío («Todavía no…», «Sin…») | Entrar con las cuentas sin datos (`@pasada.invalid`, las crea `scripts/fixtures/pasada-android.mjs`) y recorrer grupos A y B | Con el grupo A |
| Cargando | 8 `loading.tsx` (general, Inicio, Cronograma, Más, Configuración, Pendiente, Completar perfil, Reunión pública) y el vigilante `LoadingWatchdog` (aviso a los 8 s, detenido a los 20 s) | Captura apenas se abre la ruta en el servidor de desarrollo (la primera visita compila y muestra el esqueleto); el estado «lento» y «detenido» se fuerza con tiempos cortos | **Al final**, cuando la otra sesión cierre los esqueletos |
| Error | `error.tsx` en la raíz y en `(interno)`, y `not-found` en 4 rutas | Abrir una reunión con un ID inexistente (`cronograma/<id falso>`), y un error forzado con el servidor local de datos apagado | Una vez, aparte |
| Sin conexión | `OfflineBanner` (solo mira `navigator.onLine`), `OfflineSync` y la consola en vivo | Dos pasos: (1) **banner**: apagar Wi-Fi y datos del celular, porque `localhost` llega por el túnel USB y no cae solo; (2) **fallo real**: cortar el túnel con `adb reverse --remove tcp:3000` y restaurarlo con `adb reverse tcp:3000 tcp:3000`. Problema conocido (M5 de la pasada Android): sin conexión, la caché muestra «Ingresar» con la sesión iniciada | Una vez, aparte |

Los errores de formulario no necesitan captura aparte: son 52 avisos en línea y se ven al recorrer cada pantalla.

## 7. Progreso

- [~] A (7 de 7 vistas, tema claro, lente Administración; faltan tema oscuro y otras lentes) · [ ] Modales y avisos (6 familias) · [ ] B (9) · [ ] C (4) · [ ] D (5) · [ ] E (3)

## 8. Hallazgos del grupo A (Laura Méndez, Administración, tema claro, 390 px)

| ID | Pantalla | Hallazgo | Gravedad |
| --- | --- | --- | --- |
| A6 | `en-vivo/[id]` con reunión en demora | En la tarjeta «AHORA» el título «Recepción y acreditación», «de más · plan 30 min · transcurrido…» y el chip «Pasado 2 h 31 min» casi no se leen: texto claro sobre fondo rosa | **Alta** (contraste) |
| A3 | `cronograma/[id]/ver` | Durante la carga queda una pantalla en blanco, sin esqueleto: solo existe `loading.tsx` en la lista de cronograma, no en esta ruta. Visto una vez con el servidor de desarrollo compilando | Media, a confirmar en producción |
| A2 | `cronograma` | **Retirado:** la primera captura se tomó antes de que compilara la regla; en la segunda la fecha ya se ve a 14 px | — |
| A5 | `calendario` | Hueco de unos 48 px entre la bajada y «Ver matriz de cobertura» | Baja |
| A4 | `mi-area` | «Ensayo del jueves» queda suelto entre el selector y la tarjeta, sin peso de título; la cabecera junta dos párrafos y una nota antes del contenido | Baja |
| A7 | `mas` | Es la pantalla modelo: 48 px entre grupos, etiqueta de grupo a 12 px de su lista, filas de 44 px. Sin hallazgos | Ninguna |
| A1 | `inicio` | Sin etiqueta sobre el título y sin hueco extra; «Áreas» sigue más grande que el título de la tarjeta | Baja |

Pendiente de A: tema oscuro, lentes de equipo y de Programa, y los estados vacío y cargando.

### Lente Responsable de equipo (Multimedia, tema claro, 390 px)

| ID | Pantalla | Hallazgo |
| --- | --- | --- |
| E2 | `salida` | «Sesión cerrada» con dos botones; sin hallazgos |
| E1 | `ingresar` | Formulario limpio; el enlace «Ver agenda pública» queda aislado abajo, con mucho aire entre los tres enlaces |
| E1 | `completar-perfil` | Pantalla larga; el aviso de Brave para guardar la contraseña tapa el título (es del navegador, no de la app) |
| A1 | `inicio` | Sin botón «Nueva reunión»; aparece «Tu cuenta está lista» como título suelto sobre dos tarjetas con verdes distintos |
| A2 | `cronograma` | Sin «Nueva reunión»; tres botones por reunión que se parten en dos filas |
| A4 | `mi-area` | «Encuentro · día 1» suelto entre el selector y la tarjeta (igual que en Administración) |
| A6 | `en-vivo/[id]` | **El mismo error de contraste** en la tarjeta «AHORA», con el chip «Solo ver» |

**Nota de método:** el celular apaga la pantalla entre capturas; cada captura envía antes una orden de despertar. Las cuentas ficticias de rol viven en la base local (`rol-*@cronounidos.invalid`, organización «Iglesia Demo Pasada»); las contraseñas están en un archivo temporal fuera del repositorio.

### Lente Programa (cuenta `produccion`, tema claro, 390 px)

| ID | Pantalla | Hallazgo |
| --- | --- | --- |
| A1 | `inicio` | Una sola tarjeta junta reunión en curso, botón «Abrir en vivo» y «Para atender». «Agregar a mi calendario» queda con unos 48 px de hueco sobre él, tras «Tus asignaciones · 1» |
| A2 | `cronograma` | Con «Nueva reunión»; fecha a 14 px y título en 600: la jerarquía se lee |
| A6 | `en-vivo/[id]` | Tercera lente con el mismo contraste roto en «AHORA»; además un aviso amarillo «Laura Méndez perdió la conexión hace 12 min» que sí se lee bien |

## 9. Recorrido completo en el celular, enfocado en tipografía y ritmo (16/11/2026)

Cuentas: Administración (`admin@pasada`), Programa (`produccion@pasada`), Responsable de Multimedia (`rmulti@pasada`), Música (`imus@pasada`) y público. Tema claro en todas; oscuro en Inicio, Cronograma, Personas, Cobertura, Administración, editor, Puestos, En vivo y Ver. Sin captura: `ensayos/[id]`, `material/[id]`, `administracion/personas/[userId]`, `completar-perfil`, `actualizar-clave`, `cambiar-clave`, `confirmar-enlace` y los modales y avisos de la sección 3.

| ID | Pantalla | Hallazgo de tipografía o ritmo | Gravedad |
| --- | --- | --- | --- |
| D2 | `administracion/*` (5 pestañas) | La navegación se parte en una grilla 2-2-1, con «Diagnóstico» centrada y sola; la pestaña activa subraya solo media columna. Se repite en las 5 vistas | **Alta** |
| B2 | `cronograma/[id]/puestos` | El h1 compuesto «Puestos · Encuentro · día 1» ocupa dos líneas; «Participantes» usa h1 corto más subtítulo de 14 px. Dos patrones para la misma familia | Media |
| B6, C1, D5 | `pedidos`, `canciones`, `feedback` | Las líneas de datos (autor, fecha, «Disponible desde…») van a 16 px muted; el resto de las pantallas usa 14 px | Media |
| B8 | `ensayos` | Título, fecha, hora y estado corren en un solo párrafo que se parte a mitad de dato; hay unos 48 px de hueco antes del primer ítem | Media |
| A3 | `cronograma/[id]/ver` | Cuatro botones de acción se parten en dos filas; el aviso «Modo consulta» pesa más que la acción | Baja |
| E3 | `reuniones/[id]` (público) | La hora va en 16/600 y el nombre de la actividad en 14 muted: manda el dato y no el contenido | Baja |
| D5 | `feedback/admin` | Índice de reuniones como enlaces de 14 px subrayados con mucho hueco; los cuatro totales van como líneas sueltas de 16 px | Baja |
| B1 | `cronograma/nueva` | El h1 queda dentro de la tarjeta del formulario; las demás pantallas lo tienen fuera | Baja |
| A6 | `en-vivo/[id]` | El contraste roto de «AHORA» ocurre solo en tema claro; en oscuro se lee | **Alta** (ya listada) |
| — | `cronograma/[id]/equipos` | La ruta no existe: muestra «No encontramos esta página» (sirve como captura del estado de error) | — |

Sin hallazgos: `confirmaciones`, `disponibilidad`, `notas`, `configuracion`, `registro`, `ingresar`, `cobertura` (salvo la tarjeta huérfana) y `mas`, que sigue siendo la pantalla modelo.

## 10. Patrones aplicados y registrados en DESIGN.md (16/11/2026)

Aplicado en la app y verificado en el celular (claro y oscuro): pestañas de administración en una fila deslizable, pedidos (meta 14 y bloque de respuesta), puestos (h1 corto), ensayos (título + chip), ver cronograma (dos acciones + «···», «Modo consulta» en la línea de datos), agenda pública (actividad manda), Inicio (acción bajo la lista, «Áreas» como sección), Calendario (enlace en la cabecera, mes 20/600), Mi área (título de sección, sin leyenda con JS), Editor («+» chico) y Matriz («Confirmados» arriba, ⚠ en críticos). Registrado en `DESIGN.md` → «Patrones de pantalla»; `tests/design-patterns.test.ts` vigila que las clases nombradas existan.

Pendiente: bloque del editor con hora y estado en una línea de 14 px (grilla con reglas de escritorio); niveles de título saltados en Cronograma y Personas; barras laterales de 4 px en Diagnóstico (DESIGN.md pide punto de estado); modales y estados de carga/vacío/offline.
