# Auditoría UX/UI — modo escritorio (2026-11-03)

Solo lectura: no se modificó código. Las capturas citadas están en `img/`.

## 1. Alcance y método

- **Entorno:** Next dev server (`web-local-stack`, puerto 3100) sobre la base Supabase local desechable `cronounidos-e2e-disposable`. Sirve el árbol de trabajo actual de `feat/access-denied-ui`, con cambios sin commitear.
- **Navegador:** Google Chrome headless (Chromium), 1440×900, tema claro. Pasada adicional en tema oscuro con admin y sin sesión. Revisión puntual a 1280×720.
- **Roles temporales** (`audit-ux-*@cronounidos.invalid`, org `unidos-demo`), creados con la RPC real `save_member_access`: Admin, Producción, Consulta, Responsable (Media), Colabora (Alabanza), Solo ve (FOH/Audio), Sin rol, Pendiente, más visitante sin sesión.
- **Cobertura:** 34 rutas × 9 perfiles = 286 visitas. Tras descartar las repetidas entre roles (misma URL final y mismo contenido de `<main>`) quedan **90 pantallas únicas**.
- **Automático por pantalla:** axe-core (WCAG 2.0/2.1/2.2 A/AA + buenas prácticas), tipografías y tamaños computados, objetivos < 24 px, nombres accesibles, desbordes, primeros 6 Tab con anillo de foco, errores de consola y HTTP.
- **Manual:** revisión visual de las pantallas representativas y pruebas dirigidas de modales, desplegables, validación y error de login.

**Limitaciones (importan para leer los hallazgos):**
- Datos mínimos: 1 reunión publicada, 2 personas, 0 asignaciones, 0 avisos. Los estados con datos densos (listas largas, truncados reales, cobertura con colores) **no se auditaron**.
- Es Chromium, no WebKit. Esta auditoría no valida Safari.
- Dev server: puede haber diferencias menores con producción (fuentes, hidratación).
- No se recorrieron por clic todos los formularios de alta/edición ni los flujos de escritura completos.
- `/repertorio/[id]` y `/material/[id]` se probaron con el id de una canción, no de una reunión. Su pantalla de «sin acceso» incluso para Admin es un artefacto de la prueba, **no un hallazgo**.

## 2. Pantallas distintas por rol

Una fila por ruta; entre paréntesis, cuántas variantes reales hay.

| Ruta | Variantes (qué roles las ven) |
|---|---|
| `/repertorio`, `/confirmaciones`, `/disponibilidad`, `/avisos` | 1 — idéntica para los 7 roles aprobados (el menú lateral sí cambia) |
| `/inicio` | 1 estructura para los 7 roles aprobados; el contenido solo cambia por datos personales (nombre, rol, área) |
| `/cronograma`, `/cronograma/nueva`, `/catalogos`, `/contenidos`, `/cobertura`, `/cobertura/personas`, `/calendario`, `/cronograma/[id]`, `/ver`, `/compartir`, `/participantes`, `/equipos/[t]` | 2 — Admin+Producción ven la herramienta; Consulta, Responsable, Colabora, Solo ve y Sin rol ven lo mismo (denegado, vista de solo lectura o vacío) |
| `/administracion/*` (5 rutas), `/feedback/admin` | 2 — Admin vs. denegado para los otros 6 |
| `/canciones` | 3 — Admin, Producción, resto (denegado) |
| `/pedidos` | 3 — Admin/Producción/Responsable, Consulta, resto |
| `/mi-area` | 5 — una por área (Media, Alabanza, FOH) + «sin área» (Consulta/Sin rol) + Admin/Producción |
| `/mi-area/equipo` | 2 — Responsable vs. resto |
| `/personas` | 4 — Admin, Producción, Responsable, resto |
| `/cronograma/[id]/puestos` | 3 — Admin/Producción, Responsable, resto (denegado) |
| `/en-vivo/[id]` | 1 consola para los 7 roles; el hash cambia por el reloj en vivo. No se verificó si la barra de control difiere por rol |
| `/mas` | 3 — Admin, Producción, resto |
| Pendiente | todas las rutas internas → `/pendiente` (1 pantalla) |
| Sin sesión | `/`, `/ingresar`, `/registro`, `/recuperar`, `/salida`, `/configuracion`, `/reuniones/[id]`, 3 `/demo/*` |

## 3. Hallazgos

Severidad por impacto en uso real de escritorio. «Evidencia» indica captura o medición.

### Alta

**A1 · El menú lateral no se puede recorrer en pantallas de baja altura.**
`.sidebar` es `position: fixed` con 13 ítems y no tiene `overflow-y` ([globals.css:503-514](src/app/globals.css:503)). A 1280×720 el contenido mide 1003 px contra 720 de alto visible: «Mi disponibilidad», «Mi feedback», «Administración» y «Configuración» quedan fuera de pantalla y no hay forma de hacer scroll hasta ellos con el mouse. A 1440×900 «Configuración» ya queda cortado. Evidencia: `img/14-sidebar-1280x720.png`, `img/02-cronograma.png`. Los ítems de dos líneas («Personas y equipos», «Biblioteca de canciones», «Repertorio y material») agravan el problema.
*Sugerencia:* `overflow-y: auto` en el `nav`, o reducir el espaciado vertical y evitar los saltos de línea.

**A2 · Contraste insuficiente del texto secundario en casi todas las pantallas.**
`#70787b` sobre `#f2eee0` da **3,87:1** (mínimo 4,5:1) en texto de 13 px, en 87 de 90 pantallas (246 nodos). `--muted` en `tokens.css:19` es `#5f6d66`, así que el color efectivo sale de otra capa (opacidad o mezcla) sobre ese token. También fallan las píldoras verdes (`#4a7a2e` sobre `#e6ebc8`, 4,15:1), los enlaces verdes de 16 px (4,39:1) y `#5f6d66` sobre rojo claro en En vivo (4,47:1). En tema oscuro solo falla `#9aa0a7` sobre `#364651` (3,69:1) en 2 pantallas.
*Sugerencia:* corregir en `tokens.css` (única fuente de colores).

**A3 · Textos de «sin acceso» desactualizados y tratamiento inconsistente.**
- La copia dice «Hace falta el perfil Editor para crear reuniones» ([src/lib/editor/server.ts:7](src/lib/editor/server.ts:7), y línea 11). «Editor» ya no existe en el modelo de roles (Admin, Producción, Consulta, Responsable…). Aparece también en pantallas que no crean nada: `/cronograma/[id]`, `/catalogos`, `/contenidos`. Evidencia: `img/11-denegado-consulta.png`.
- Los denegados usan al menos 4 formatos distintos:
  - tarjeta «No tenés acceso a esto» (la mayoría);
  - frase suelta en `/cobertura` («Esta matriz es para Producción y Admin.»);
  - frases sueltas en `/canciones`, `/puestos` y `/repertorio`;
  - «No encontramos esta reunión» en `/compartir` y `/equipos/[t]`.
- `/cobertura/personas` muestra «No hay reuniones en este mes.» a los roles sin permiso. Es engañoso: parece un estado vacío, no un bloqueo.

**A4 · Desplegables que no se cierran con Escape ni con clic afuera.**
«Más acciones» (editor) y «Gestionar» (Personas) son `<details>`. Medido: siguen abiertos tras Esc y tras clic fuera, no exponen `role=menu` ni `aria-expanded`, y las acciones del panel «Gestionar» se muestran en línea empujando el contenido (`img/16-gestionar-abierto.png`). Un panel abierto incluso quedó visible detrás del modal «Agregar bloque» (`img/12-modal-agregar-bloque.png`).

**A5 · Todas las pestañas del navegador se llaman igual.**
89 de 90 pantallas tienen `<title>` = «Crono US» (`layout.tsx` define la plantilla pero las páginas casi nunca aportan título). Incumple WCAG 2.4.2 y hace inútiles el historial y las pestañas. Además `/demo/sistema` sale con el sufijo duplicado «… · Crono US · Crono US».

### Media

**M1 · Jerarquía y escala tipográfica.**
Tamaños en uso: 11,2 / 12,8 / 13 / 14 / 16 / 20 / 28 / 42,4 / 80 px, con 12,8 y 13 casi idénticos. Los títulos de tarjeta (20 px) pesan casi igual que el cuerpo (`img/01-inicio.png`). El `h1` mide 42 px en páginas y 28 px en formularios (`/cronograma/nueva`, `/ingresar`). `/cobertura` y el editor `/cronograma/[id]` **no tienen `h1`** (el título es un `div`).

**M2 · Jerarquía de acciones primarias y destructivas.**
- «Revisar y aprobar» (la acción principal del flujo de pendientes) es un botón fantasma sin borde, menos visible que «Abrir ficha» (`img/08-admin-personas.png`).
- «Eliminar» (Contenidos, Gestionar) y «Cancelar reunión» usan el mismo estilo neutro que «Editar», sin color ni separación de peligro. En Gestionar «Eliminar» incluso lleva chevron, como si fuera un submenú (`img/16-gestionar-abierto.png`).

**M3 · Densidad de escritorio desaprovechada.**
Todo se apila en una columna a todo el ancho: Inicio con 9 tarjetas (`img/01-inicio.png`), Administración › Personas con 9 filas de ~150 px y el botón debajo del texto (`img/08-admin-personas.png`), Contenidos con tarjetas casi vacías (`img/09-contenidos.png`). En Cobertura y En vivo el contenido ocupa la mitad izquierda. En el modo en vivo, «Tomar el control» queda al final de la página, debajo del pliegue (`img/04-en-vivo.png`). A 1280 px la fila de persona cambia de layout: «Gestionar» pasa de la derecha a debajo.

**M4 · Controles y patrones inconsistentes.**
- Selector «Bloque predefinido…» del editor sin caja (los otros selects sí).
- Casilla nativa en el azul del navegador en «Persona activa», 13–22 px (`img/15-modal-agregar-persona.png`).
- Cuatro estilos de pestañas: enlaces verdes sin estado activo visible en el editor, pestañas con ícono en Personas, botones tipo píldora en Cobertura, botones con borde en Cronograma. Ninguna tiene `role=tab`.
- Disclosures `<details>` con el triángulo del navegador («Datos de la reunión», «Duplicar reunión», «Agregar …») en tarjetas muy altas para una sola línea.
- Enlaces sin subrayado ni color diferenciador (p. ej. «Ver biblioteca de canciones»), frente a otros subrayados en el pie de Inicio.

**M5 · Modales.** Funcionan bien (foco entra, Tab queda dentro, Esc cierra, el foco vuelve al disparador). Detalles:
- Dos patrones de cierre: «Cancelar» como texto (Agregar bloque) y botón «✕» (Agregar persona).
- Falta `aria-modal`.
- En «Agregar bloque», 6 de 9 tipos usan el mismo ícono de lista (`img/12-modal-agregar-bloque.png`).

**M6 · Iconografía incoherente entre menús.**
Sidebar vs. `/mas`: Confirmaciones usa doble check vs. escudo; Administración usa escudo vs. llave. En `/mas`, «Mi espacio» muestra un ícono de «entrar» con la sesión iniciada. `/mas` es una página pensada para móvil que en escritorio duplica la sidebar completa (`img/10-mas.png`).

**M7 · Cabecera redundante.**
- «Unidos para Servir» aparece dos veces (logo de la sidebar y cabecera).
- «Mi espacio» es un simple enlace a `/inicio`, duplicado de «Inicio», y su nombre sugiere un menú de cuenta.
- La campana es un enlace a `/avisos` sin contador ni indicador visible.

**M8 · Páginas públicas con 244 px vacíos a la izquierda.**
Se reserva el hueco de la sidebar aunque no exista (`img/13-publico-agenda.png`).

**M9 · Objetivos táctiles/clic pequeños.**
Enlaces de 22 px de alto («‹ Volver al cronograma», «Puestos», «Confirmaciones», «Participantes», «Mi disponibilidad») y casillas de 13–22 px en varias pantallas. WCAG 2.5.8 pide 24 px.

**M10 · Uso del color con significado cruzado.**
- «Pendiente» y «Áreas» se muestran en verde (color de éxito).
- Los estados vacíos de Cobertura usan caja verde.
- El azul de «AHORA» queda fuera del resto de la paleta.
- En tema oscuro el color primario pasa de verde a celeste (`img/03-editor.png` vs. `img/17-oscuro-editor.png`), lo que cambia la identidad.

### Baja

- Hidratación: mismatch SSR/cliente en `/demo/editor` (única advertencia de consola).
- `/reuniones/[id]`: salto de `h3` sin `h2` (heading-order).
- Calendario: celda truncada («10:00 · DEM…»), selector de día redundante con la grilla y leyenda poco clara («Mitad izquierda: cobertura · mitad derecha: tipo de reunión») (`img/05-calendario.png`).
- En vivo: «Real: 11:27 — —» muestra marcadores sin explicar; contadores extremos (+35:59:40, −142 h 33 min) no se acotan (dato demo, pero vale el caso límite).
- Inicio muestra a Admin la tarjeta «Tu cuenta está lista… Todavía no tenés un área asignada» y un bloque «Tu cuenta» con «Cerrar sesión» que repite el menú.

## 4. Lo que funciona bien

- Una sola familia tipográfica (Nunito Sans) y monoespaciada solo donde corresponde. `lang="es-AR"` en todo. Sin desbordes horizontales, sin imágenes sin `alt`, sin controles sin nombre accesible.
- Enlace «Saltar al contenido» y anillo de foco visible en todos los primeros Tab de las 90 pantallas.
- Tema oscuro sólido: 2 pantallas con falla de contraste (revisado con Admin y visitante) frente a 87 en el claro.
- Modales con trampa de foco correcta; error de login anunciado con `role=alert`; validación del formulario de reunión mueve el foco al primer campo inválido.
- Rutas protegidas redirigen según rol y el pendiente siempre cae en `/pendiente`.

## 5. Cómo reproducir

Los scripts (`provision.mjs`, `capture.mjs`, `interact.mjs`) están en el directorio temporal de la sesión, fuera del repo. Los usuarios `audit-ux-*` siguen en la base desechable; el aprovisionamiento se puede repetir y se pueden borrar por prefijo de correo.

## 6. Pendiente de cubrir

- Datos densos (varias reuniones, asignaciones, cobertura roja/amarilla/verde, avisos, feedback) para validar listas largas, truncados y estados de color.
- Estados de error del servidor y de persistencia con rollback (drag & drop del timeline).
- Safari/WebKit (Simulador) y modo móvil, fuera del alcance pedido.
