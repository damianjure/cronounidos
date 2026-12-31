# Rediseño de Crono US — traspaso para el equipo de desarrollo

> Preparado el 30/10/2026 a partir de una auditoría de todas las pantallas con los siete roles.
> Estado: **diagnóstico y plan terminados; no se cambió código de la aplicación.**
> Lo único que se agregó al repositorio es esta carpeta y `scripts/fixtures/local-roles.mjs`.

## 1. Qué hay que hacer, en una frase

Llevar a la aplicación los cambios de interfaz y de textos que muestran los wireframes (`wireframes-crono.html`), siguiendo el plan por PR (`plan-crono.html` y la sección 6 de este documento). Es **solo interfaz y textos: ninguna migración de base** y ninguna regla de acceso se afloja.

Fecha objetivo: el uso real se retrasó una semana, alrededor del **9 de noviembre de 2026**. Se intenta hacer todo; si el tiempo no alcanza, queda afuera la fase 7 y los PR más chicos de la fase 5.

## 2. Qué incluye esta carpeta

| Archivo | Para qué sirve |
|---|---|
| `wireframes-crono.html` | 16 pantallas con «Hoy» y «Propuesta», todos los textos, matriz de roles y pruebas. Abrilo en el navegador. |
| `plan-crono.html` | El plan por fases y PR, con riesgos y orden. |
| `HANDOFF.md` | Este documento: contexto, reglas, preparación del entorno, plan y textos. |
| `PROMPT.md` | Prompt para pegarle a la IA que te ayude a desarrollar. |
| `../../scripts/fixtures/local-roles.mjs` | Crea una cuenta ficticia por rol en tu Supabase local. |

Documentos del repositorio que hay que leer **antes de empezar**: `AGENTS.md`, `DESIGN.md`, `docs/STATUS.md`, `docs/DECISIONS.md`, `docs/producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md`, `docs/archivo/MATRIZ-UI.md` y `docs/ULTIMO-SPRINT.md`.

## 3. Reglas que no se negocian

Salen de `AGENTS.md`; acá van las que más importan para este trabajo.

1. **No uses el Supabase real.** El proyecto `ivmhgizuofxdvvvzdxnl` es el mismo para Preview y Production y ya tiene la cuenta real del administrador. No corras `supabase db push`, `db reset --linked` ni nada con `--linked`. Todo se prueba en un Supabase **local**.
2. **Prohibido** exponer `service_role`, secretos o tokens en el cliente, en GitHub o en variables `NEXT_PUBLIC_*`.
3. **Colores solo desde `src/app/tokens.css`.** Nunca un color escrito en un componente ni en el CSS. Los estados nuevos (verde, naranja, rojo del cronómetro) usan los tokens de estado que ya existen; si falta uno, se agrega en `tokens.css`.
4. **Ninguna regla de acceso se afloja.** Los PR de la fase 1 y 3.4 solo cambian lo que se ve y lo que se dice. Las pruebas de RLS (`npm run test:rls`) deben seguir verdes sin tocarlas.
5. **Reunión publicada y borrador siguen separados.** Ninguna API pública puede mostrar notas, datos privados ni borradores.
6. **Sin datos reales** en semillas, pruebas ni capturas: nombres, teléfonos, notas o feedback. Usá los datos ficticios («DEMO»).
7. **No toques** los Supabase de `caja-chica` ni `docu-media-us`.
8. **No implementes** WhatsApp, Google OAuth nuevo ni ProPresenter. (El botón de Google que ya existe se queda como está, controlado por `GOOGLE_AUTH_ENABLED`.)
9. **Commits convencionales** (`feat(nav): …`, `fix(live): …`), en español o inglés, pero uno solo de los dos en todo el PR. PR de unas **400 líneas como máximo**; si crece, se parte.
10. **Primero el test que falla, después el cambio** (cuando hay un test ejecutable y un resultado claro). Cada comando, opción o mensaje que cambies actualiza también la ayuda y la documentación.
11. **Actualizá `docs/STATUS.md`** en cada PR con lo que cambió y lo que quedó sin verificar.
12. **No hagas merge ni push a `main` sin que el dueño lo apruebe.** Vercel despliega `main` a producción. Los PR se abren y se esperan.

> El repositorio tiene un workflow de GitHub Actions (`.github/workflows/ci.yml`), pero el dueño no depende de él. Corré las comprobaciones en tu máquina (sección 8) y no cierres un PR por un check de Actions en rojo sin hablar con el dueño.

## 4. Preparar el entorno (una sola vez)

Requisitos: Node.js 24 LTS, npm, Supabase CLI, Docker (Docker Desktop, Colima o equivalente).

```bash
git clone git@github.com:damianjure/cronounidos.git
cd cronounidos
npm ci
cp .env.example .env.local
```

Iniciá el Supabase local. Si el servicio opcional `vector` falla por el socket de Docker (pasa con Colima), excluilo:

```bash
supabase start --exclude vector
supabase db reset --local      # aplica migraciones y la seed ficticia; solo afecta la base local
supabase status -o json        # copiá API_URL, PUBLISHABLE_KEY y SERVICE_ROLE_KEY
```

Completá `.env.local` con los valores **locales** (nunca los de producción):

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY del status>
SUPABASE_SECRET_KEY=<SERVICE_ROLE_KEY del status>
APP_URL=http://127.0.0.1:3000
ACCESS_REQUEST_ORG_SLUG=unidos-demo
```

`ACCESS_REQUEST_ORG_SLUG` es la organización a la que la pantalla pendiente solicita acceso; `unidos-demo` es la de la seed local. Sin ese valor, la pantalla no ofrece «Solicitar acceso».

Dejá en blanco `NEXT_PUBLIC_BASE_PATH`, `BREVO_API_KEY` y las variables de feedback; `GOOGLE_AUTH_ENABLED` también en blanco. Después:

```bash
node scripts/fixtures/local-roles.mjs   # crea una cuenta ficticia por rol
npm run dev                              # http://127.0.0.1:3000
```

El script guarda las contraseñas, generadas al azar, en `crono-role-creds.json` dentro de la carpeta temporal del sistema (permisos 600) y **no las imprime**. Se puede volver a correr: renueva las contraseñas sin duplicar cuentas. Si tu stack local usa otra carpeta de trabajo, pasá `SUPABASE_WORKDIR=<carpeta con supabase/config.toml>`.

Cuentas que crea (todas con correo `rol-<nombre>@cronounidos.invalid`):

| Cuenta | Perfil |
|---|---|
| `rol-admin` | Admin |
| `rol-produccion` | Producción |
| `rol-consulta` | Consulta |
| `rol-responsable` | Responsable de área (equipo «Media») |
| `rol-colabora` | Colabora en «Media» (se muestra como «Integrante») |
| `rol-solo-ve` | Solo ve en «Media» (se muestra como «Integrante») |
| `rol-pendiente` | Cuenta sin aprobar |

Para ver el modo en vivo necesitás una reunión **publicada**: creala y publicala con la cuenta `rol-admin` o `rol-produccion`. La seed local no trae reuniones.

## 5. Cómo se probó la auditoría (para que repitas lo mismo)

Se entró por el formulario de la app local con cada cuenta y se abrieron las rutas. Resultados que tenés que poder reproducir **antes** del cambio y ver corregidos **después**:

| Situación | Resultado hoy |
|---|---|
| Invitado, `/` | Muestra el menú interno completo (Inicio, Crono, Personas, Confirmaciones…). Cada entrada lo manda a Ingresar. |
| Pendiente, cualquier ruta interna | Lo devuelve a «Tu acceso está pendiente», que muestra el menú interno y pide un «Identificador de la organización *» ya completado con «unidos». |
| Consulta, Colabora, Solo ve, Responsable en `/cronograma/nueva` o `/cronograma/catalogos` | «No pudimos cargar esta página. Revisá tu conexión…» (es un permiso, no la conexión). |
| Consulta o Producción en `/administracion` | «Tu cuenta no tiene permiso para administrar accesos.» |
| Cualquier no-admin en `/administracion/reportes`, `/administracion/diagnostico`, `/feedback/admin` | 404 «No encontramos esta página». |
| Consulta, Colabora, Responsable en `/en-vivo/[id]` | Consola en solo lectura: «Vista de consulta. Para operar se necesita permiso global de operación en vivo.» |
| Cualquier rol en `/en-vivo/[id]` de una reunión de otra organización o inexistente | «No se pudo sincronizar la reunión. Revisá tu conexión y permisos.» |
| Producción en la vista escenario | Número grande = tiempo **transcurrido** (00:17); la consola muestra el **restante** (19:56). Sin color de estado. «Finalizar y avanzar» a lo ancho. |
| Admin sin persona vinculada, `/disponibilidad` | «Tu cuenta todavía no está vinculada a una persona del directorio. Pedile a administración que la vincule…» |

## 6. El plan, PR por PR

Orden: **1 → (4.1 y 4.2 en paralelo con 2) → 3 → 4.3 y 4.4 → 5 → 6 → 7.** La fila de cada PR dice qué cambia, dónde y cómo se prueba. Los textos exactos están en la sección 7. Tamaños: S chico, M normal, L grande (conviene partirlo).

### Fase 1 · Acceso y roles

| PR | Cambio | Archivos | Pruebas |
|---|---|---|---|
| 1.1 (S) | Sin sesión: barra con marca y «Ingresar», sin menú lateral ni inferior. Pendiente: solo «Ver agenda pública» y «Cerrar sesión». | `src/lib/nav.ts` (`navigationFor`), `src/components/shell.tsx`, `use-nav-context.ts` | Ampliar `tests/nav.test.ts` con invitado y pendiente. |
| 1.2 (M) | **Una sola pantalla «No tenés acceso a esto»** con el motivo y «Volver a Inicio». `editorContext` deja de lanzar un error genérico. La usan Administración, Reportes, Diagnóstico, Feedback admin y En vivo. Reemplaza los 404 de permisos. | componente nuevo junto a `src/components/missing-page.tsx`; `src/lib/editor/server.ts`; `src/app/(interno)/administracion/*`, `feedback/admin`, `en-vivo/[id]`; `src/app/error.tsx` | Un test por guard. Probar con Consulta, Colabora y Producción. RLS sin cambios. **Verificador independiente.** |
| 1.3 (S) | Pendiente rehecha: sin campo de organización ni menú. El identificador viaja oculto desde el servidor. | `src/app/pendiente/page.tsx`, `src/app/auth/actions.ts` (`requestAccess`) | `tests/auth.test.ts`: sigue llamando a `request_access` con el identificador correcto. |
| 1.4 (S) | «Vincularme» para el admin sin persona; «Pedir vínculo» para los demás. | `src/app/(interno)/disponibilidad/page.tsx`, `administracion/page.tsx` | `tests/availability.test.ts` y una prueba con `rol-admin`. |
| 1.5 (M) | Menú completo por rol; «En vivo» para todos mientras haya reunión en curso; «Crono» pasa a «Cronograma». | `src/lib/nav.ts`, `nav-context.ts` | `nav.test.ts` y `nav-context.test.ts` con una tabla de siete roles. Revisar los enlaces que usan las claves del menú. |
| 1.6 (S) | Errores del vivo con tres causas: sin conexión, sin permiso, reunión de otra organización. | `src/app/(interno)/en-vivo/[id]/actions.ts` (`readLive`) | `tests/live-actions-diagnostics.test.ts`: un caso por causa. |

Menú por rol que queda (1.5): **Integrante** (Solo ve/Colabora): Inicio, Mi área, Calendario, Mi disponibilidad, Mi feedback. **Responsable**: lo mismo más lo que ya tiene. **Producción**: suma Cronograma, Confirmaciones, Pedidos. **Admin**: suma Personas y Administración.

### Fase 2 · Pantallas de uso diario

| PR | Pantalla | Cambio | Archivos | Pruebas |
|---|---|---|---|---|
| 2.1 (M) | Agenda pública | Tarjeta de la próxima reunión + lista «Después»; quien tiene sesión no ve «Ingresar». | `src/app/page.tsx`, `src/components/public-agenda.tsx`, `src/lib/agenda/` | `agenda-model.test.ts`, `agenda-scope.test.ts` verdes. |
| 2.2 (M) | Inicio del admin | Tarjeta principal con barra «0 de 6» y botón «Completar áreas pendientes»; «Falta resolver»; áreas como chips; sin «Sin tareas necesarias». Al Responsable se le agrega un acceso a Mi área. | `src/app/(interno)/inicio/page.tsx`, `src/lib/home-next.ts`, `area-prep.ts` | `home-next.test.ts`, `home-actions.test.ts`. |
| 2.3 (M) | Cronograma | «+ Nueva reunión» arriba; «Tipos y plantillas» y «Contenidos» al «⋯»; filtros en una línea; fila con fecha, estado y «Abrir editor»; «Cancelar reunión» dentro de «⋯»; quien no edita no ve «Prepará cada encuentro…». | `src/app/(interno)/cronograma/page.tsx`, `src/lib/schedule-list.ts` | `schedule-list.test.ts` + E2E con Producción y Responsable. |
| 2.4 (S) | Ingreso | «Entrá a tu equipo»; Google arriba; separador «o con tu correo»; sin asteriscos. | `src/components/auth-form.tsx` | Test con `GOOGLE_AUTH_ENABLED` en ambos valores; E2E de ingreso. |
| 2.5 (M) | Confirmaciones | Pestañas por reunión; «0 de 12 confirmados»; filtro Pendientes/Todos; una fila por persona con «Confirmar» y «No puedo»; lo masivo e historial en «⋯». | `src/app/(interno)/confirmaciones/page.tsx`, `src/lib/confirmations/` | `confirmations.test.ts`: las acciones masivas siguen disponibles, solo movidas. |

### Fase 3 · Edición y administración

| PR | Pantalla | Cambio | Pruebas |
|---|---|---|---|
| 3.1a (M) | Editor, encabezado | Pestañas «Actividades · Puestos · En vivo»; un solo «Publicar» con «Guardado ✓»; datos de la reunión en una tarjeta; «1 persona» en vez de «1 responsable(s)». | `tests/e2e/editor*.spec.ts`; arrastre táctil y alternativa con teclado siguen funcionando. |
| 3.1b (L) | Editor, detalle | Hoja con pestañas «Datos · Personas · Canciones · Más»; instrucciones de arrastre en un «?»; «Elegí un equipo». **No se toca la lógica de guardado ni de versiones.** | E2E del editor + prueba de conflicto de versión. **Verificador independiente.** |
| 3.2 (M) | Puestos + Participantes | Barra de cobertura arriba; un puesto por tarjeta; «Reemplazar» a la vista; Participantes dentro del «⋯». | `coverage-participants.test.ts`; la regla crítico/requerido/opcional intacta. |
| 3.3 (M) | Mi área | Dos selectores; estado del área como protagonista; indicaciones como lista. **«Solo ve» y «Colabora» se fusionan en «Integrante» en la interfaz** (actualizar etiquetas en `src/lib/area-roles.ts`; **no cambiar** los valores `viewer` y `collaborator` de la base). | `area-roles.test.ts`, `area-prep.test.ts`. |
| 3.4 (L) | Administración | Pestañas «Personas · Pendientes · Invitar»; cada cuenta con su perfil y «Editar acceso»; permisos finos plegados; Reportes y Diagnóstico como entradas del menú. **Se usa `save_member_access` tal como está.** Probar que no se pueda quitar al último admin. | `member-access-action.test.ts`, `admin-input.test.ts`, `admin-provision.test.ts` + prueba con dos admins. **Verificador independiente.** |

### Fase 4 · Modo en vivo

| PR | Cambio | Archivos | Pruebas |
|---|---|---|---|
| 4.1 (M) | Tiempo **restante** en grande en consola y escenario. Verde hasta el último cuarto, naranja en el último, rojo con «+0:42» al pasarse; **siempre con texto** además del color. «Desvío de inicio: −35 h 4 min» → «En hora», «+3 min tarde», «2 min antes». | `src/components/live/live-console.tsx`, `src/lib/live/model.ts`, `tokens.css` solo si falta un token | `tests/live.test.ts`: en hora, último cuarto, pasado, reunión de otro día. Revisión visual con una reunión corriendo. **Verificador independiente.** |
| 4.2 (M) | Vista escenario: botón **«Controles ⌃»** que muestra u oculta «Finalizar y avanzar». **Arranca siempre cerrado** al entrar. El reloj y el estado siguen igual. Sin ruta nueva. | `live-console.tsx` | `live.test.ts` + E2E: con el escenario abierto, un toque accidental no cierra la actividad. **Verificador independiente.** |
| 4.3 (M) | Consola en dos columnas (ahora y siguiente a la izquierda; mensajes y control a la derecha); barra de acciones fuera del contenido; pastilla «Solo ver» para quien no opera. | `live-console.tsx` | E2E móvil y escritorio. |
| 4.4 (S) | Mensaje al escenario tan grande como el título de la actividad y «hace 2 min». **Antes**, probar los atajos «Estirar 2 min» y «Cortar ya»: no se sabe si solo muestran texto o también cambian el tiempo; la etiqueta debe decirlo. | `src/components/live/live-message-banner.tsx`, `live-message-composer.tsx` | `live-actions-diagnostics.test.ts` + prueba manual de los dos atajos. |

### Fase 5 · El resto de las pantallas

Pueden agruparse de a dos o tres por PR mientras no pasen de unas 400 líneas.

| PR | Pantalla | Cambio |
|---|---|---|
| 5.1 (M) | Biblioteca de canciones | Buscador primero; «+ Agregar» abre una hoja; aviso «Ya existe: …» al escribir; dos estados vacíos distintos. |
| 5.2 (M) | Calendario | Borde de color por cobertura, punto si hay reunión, tarjeta del día elegido, leyenda en una línea. |
| 5.3 (S) | Configuración | Bloques «Este dispositivo» y «Solo en computadora»; sacar el texto de desarrollo y dejar «Estado del sistema» solo para admins. |
| 5.4 (M) | Pedidos, Repertorio, Feedback | Bandeja primero; repertorio con conteo de canciones; feedback pendiente primero. |
| 5.5 (M) | Reportes, Diagnóstico, Matriz de cobertura | Cifras arriba; semáforo de tiempo real con detalles plegados; celdas con círculo y número. |
| 5.6 (M) | Más, 404, Nueva reunión, Tipos y plantillas | Menú agrupado; 404 con motivo; Tipo y Plantilla primero en Nueva reunión; «Eliminar tipo» al menú «⋯». |
| 5.7 (S) | Textos repetidos | «Unidos para Servir» una sola vez; prefijo «DEMO ·» como pastilla; «responsable(s)» y «Sin equipo». |

### Fase 6 · Datos de prueba (no es código)

**Autorizado por el dueño solo para estos tres casos** en el Supabase real: las reuniones y respuestas de feedback «Prueba técnica de correo» (16 y 19 de octubre), la persona «da ia juuu» y la cuenta «Prueba Preview». Los datos «DEMO» **no se tocan**.

**Esta fase NO la hagas vos con tu propia sesión ni con acceso al Supabase real**: se le pide al dueño. Antes de borrar se muestra la lista exacta con identificadores y se hace una copia de lo que sale.

### Fase 7 · Identidad visual (si queda tiempo)

Migración de `tokens.css` a la paleta azul del PDF decidida en `DESIGN.md`, con auditoría de contraste previa (pendiente 3 de `docs/STATUS.md`). Todo cambio de color vive en `src/app/tokens.css`.

## 7. Textos exactos

Los textos de «Hoy» y «Propuesta» de las 16 pantallas están completos en `wireframes-crono.html`. Los que más importan, para copiar:

**Agenda pública (2.1).** Barra con marca + botón «Ingresar». Tarjeta: «Próxima reunión», día y hora, «Duración 2 h», botón «Ver horario completo». Debajo, «Después» con la lista. Pie: «¿Servís en un equipo? Ingresá y mirá tus asignaciones.» Sin reuniones: título «Sin reuniones por ahora», texto «Los líderes publican cada reunión unos días antes. Volvé a mirar pronto.» y botón «Ingresar».

**Ingreso (2.4).** Título «Entrá a tu equipo». Botón «Continuar con Google». Separador «o con tu correo». Campos «Correo» y «Contraseña» (sin asteriscos). Botón «Ingresar». Enlaces «Olvidé mi contraseña» y «Crear cuenta». Nota: «¿Primera vez? Un líder aprueba tu cuenta antes de que puedas entrar.» y enlace «Ver agenda pública».

**Pendiente (1.3).** Título «Estamos revisando tu cuenta». Texto «Un líder tiene que aprobarla. Te avisamos por correo.» Botón «Ver agenda pública». Botón secundario «Cerrar sesión».

**Sin acceso (1.2).** Título «No tenés acceso a esto». Motivo según el caso (por ejemplo «Hace falta el perfil Editor para crear reuniones.»). Botón «Volver a Inicio».

**Inicio del admin (2.2).** Saludo «Hola, <nombre>». Tarjeta: pastilla «Borrador · sin publicar», nombre y fecha de la reunión, «Áreas listas 0 de 6», botón «Completar áreas pendientes». Sección «Falta resolver» con «6 áreas sin responsable confirmado — Ver» y «1 feedback sin responder — Responder». Sección «Áreas» con chips («Anfitriones · 0/3»). Sección «Siguientes».

**Cronograma (2.3).** Título «Cronograma». Botón «+ Nueva reunión». Pestañas «Próximas» y «Historial». Buscador «Buscar reunión» y filtro «Estado». Fila: fecha, nombre, pastilla de estado, «0 de 6 áreas», botón «Abrir editor». Menú «⋯» de la reunión: «Cancelar reunión». Menú «⋯» de la barra: «Tipos y plantillas», «Contenidos». Sin resultados: «No hay reuniones con esos filtros» y enlace «Limpiar filtros».

**Confirmaciones (2.5).** Pestañas por reunión («25 oct · General»). Resumen «0 de 12 confirmados — 12 pendientes». Filtro «Pendientes / Todos». Por persona: nombre, «Director musical · 2 actividades», «Pendiente», botones «Confirmar» y «No puedo», menú «⋯» con «Confirmar todos», «No puedo en ninguno», «Volver a pendiente», «Ver historial de respuestas». Todo respondido: «Todo confirmado. No queda nadie por responder.»

**Modo en vivo (4.1, 4.2, 4.4).** Escenario: «AHORA · <actividad>», número grande con el **restante**, «restantes · de 20 min · en hora», «SIGUE · <actividad> a las 23:15», tarjeta «MENSAJE PARA ESCENARIO», enlace «Controles ⌃» y «Salir». Estados del número: «en hora», «último cuarto», «+0:42». Desvío: «En hora», «+3 min tarde», «2 min antes». Errores del vivo: «Sin conexión. Revisá tu internet.», «No tenés permiso para operar esta reunión.», «Esta reunión es de otra organización.»

**Mi área (3.3).** Dos selectores («Anfitriones ▾», «Vie 31 oct ▾»). Tarjeta con «Tu área» y la pastilla de estado; botones «Pendiente», «Lista», «No interviene». «Tareas»: «Todavía no cargaste tareas.» y «+ Agregar tarea». «Indicaciones»: una fila por bloque con la hora y la indicación; «+ Agregar» o «Editar». «Hasta 140 caracteres. Las ve quien opera en vivo.»

**Biblioteca (5.1).** Título «Canciones», botón «+ Agregar», buscador «Buscar por título o artista», etiquetas «Todas · Música · Coro · Coro y Música». Vacío: «Todavía no cargaste canciones» / «Agregá las que usan en las reuniones y quedan listas para armar el repertorio.» / botón «Agregar la primera canción». Búsqueda sin resultados: «No encontramos “…”. ¿La agregás?» Duplicado: «Ya existe: «Cuán grande es Él» · Música».

**Calendario (5.2).** «Octubre 2026», botones «‹», «Hoy», «›». Leyenda: «Borde = cobertura de puestos requeridos: verde 90% o más, naranja 60–89%, rojo menos de 60%. Punto = hay reunión.» Día sin reunión: «No hay reuniones este día» y «+ Crear reunión para el <fecha>».

**Configuración (5.3).** «Este dispositivo»: «Tema» (Sistema · Claro · Oscuro), «Zona horaria» con «Cambiar», «Instalar la app» con «Te mostramos los pasos antes de instalar.» «Solo en computadora»: «Probar vista móvil — Activar». Solo admins: «Estado del sistema — Conexión, correo y migraciones — Abrir ›».

## 8. Cómo se verifica cada PR

```bash
npm run lint
npm run typecheck
npm test                 # vitest
npm run test:rls         # necesita el Supabase local iniciado
npm run build
npm run test:e2e         # Playwright; móvil y escritorio
```

Atajo oficial: `npm run check` (lint + typecheck + test + build). Además, en cada PR:

1. Abrí las pantallas tocadas **con el rol que corresponde** (sección 4) en móvil (375 px) y en escritorio, en tema claro y oscuro.
2. Confirmá que ningún rol ve un botón, un menú o un mensaje que no le corresponde.
3. Anotá en `docs/STATUS.md` qué cambió y qué quedó sin verificar.
4. Cerrá el PR con una línea de riesgo: «Riesgo: ninguno» o «Riesgo: permisos / contrato / vivo (motivo)». Los de la fase 1.2, 3.1b, 3.4, 4.1 y 4.2 llevan revisión de otra persona antes del merge.

## 9. Lo que nadie verificó todavía

- «Ceder a», «Cerrar reunión» y el aviso de feedback posterior (modo en vivo).
- Los atajos «Estirar 2 min» y «Cortar ya».
- El calendario de días de Disponibilidad con una persona vinculada, y el detalle de una persona y de un repertorio.
- La vista escenario en un monitor o proyector real a distancia de lectura (objetivo del piloto: legible a 3 m).
- La PWA en un dispositivo físico.
- Mi área, Administración, Reportes, Personas y Pedidos con los roles «Solo ve» y «Colabora».

Si en el camino aparece algo que no coincide con este documento, la fuente de verdad es el código y `docs/STATUS.md`: avisale al dueño y anotá la diferencia.

## 10. Qué necesitás del dueño

- Acceso al repositorio `damianjure/cronounidos` (GitHub). Con eso alcanza para desarrollar.
- **Nada de Supabase real, Vercel ni Brevo.** Si algún PR parece necesitarlo, frená y preguntá.
- Aprobación de cada PR antes del merge, y la ejecución de la fase 6.
- Una decisión pendiente menor: el nombre «Integrante» es provisorio.
