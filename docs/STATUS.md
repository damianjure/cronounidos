# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Arreglos de la auditoría UX/UI — en curso (04/11/2026)

- Slice 3 (acceso/cuenta), primera unidad verificada: demos con sesión obligatoria en servidor (A-08, decisión del propietario; sin restricción adicional de rol); `/salida` pide confirmar si todavía hay sesión y solo monta la limpieza tras cerrarla (FB-A-03/FB-H-12); ingreso/registro/recuperación redirigen a quien ya entró, y actualizar clave no ofrece formulario sin sesión. Páginas dependientes de sesión forzadas a dinámicas: el navegador reprodujo que un build sin backend podía congelar el estado «sin configurar». Pruebas focalizadas y verificación global del slice en curso; falta registrar el cierre de la unidad visual.

- Rama local `feat/ux-audit-fixes-2` (el nombre `feat/ux-audit-fixes` ya lo usa otro worktree), sin push ni PR. Slice 0: integrados 17 commits de las ramas de auditoría B (6), F (5) y E (6 de UI) sin conflictos. Verificado: `eslint src tests scripts`, `typecheck`, `format:check`, `build` y tests en verde (con `--maxWorkers=2`; con todos los workers la suite integrada agota el tiempo por carga). Falta: componentes compartidos, permisos/RLS, y los slices por área.
- Slice 1 (componentes compartidos): campo de fecha/hora de iOS ya no desborda la tarjeta (FB-B-07; reproducido y corregido en iPhone 17e; en iOS un campo de fecha vacío no muestra formato), barra inferior de 5 pestañas con separación (A-10, G-01), fechas públicas sin «De» (A-03), error de formulario con caja de peligro (A-01) y enlace subrayado en avisos (A-02), motivo con rango propio por uso (FB-B-04), hora de revisión en 24 h (FB-B-09) y aviso «Deshacer» de 8 s (FB-B-02). **No se reprodujo** el textarea sin caja (C-09, FB-H-08): ya tiene borde en claro y oscuro. Menú «…» (FB-B-03/05): solo se acotó el ancho al viewport; no se reprodujo el desborde. Los chips `.pill` y el acceso denegado único van en sus slices de área y de permisos.
- Traspaso a otro agente (Codex): [UX-AUDIT-CONTINUATION.md](UX-AUDIT-CONTINUATION.md) con reglas, estado y pendientes de los slices 3–9.
- Slice 2 (permisos/RLS, migración `20261104140000_responsable_area_permissions`): el Responsable de área edita el contenido de los bloques de su equipo, comparte una reunión (`can_share_program`) y ve la cobertura de **puestos** de su equipo (`can_view_coverage`; la matriz se filtra a los equipos que lidera, y el calendario le muestra las reuniones publicadas para elegir). Personas (`can_view_people`) queda para quien lee personas (Admin, Programa incluido Colabora y el Responsable de su equipo); la matriz de personas y los participantes siguen solo para Producción. Colabora, Solo ve y Consulta no ven nada de esto: se ocultan menú y enlace de «Más», y toda página sin permiso responde el mismo 404 (`notFound()`). La migración `material_capabilities` de la rama E va en este slice. Verificado: `eslint`, `typecheck`, `format:check`, `build`, 1450 tests unitarios y toda la suite integrada en verde (11 pruebas RLS nuevas con RED observado sin la migración), más navegador de escritorio como Responsable de Media y como Colabora contra una base local descartable. **No verificado:** simulador iPhone y modo oscuro de estas pantallas. **No se reprodujo** FB-H-01 (Personas 0/0/0) ni FB-H-06 (puestos denegado): con un Responsable bien provisionado ven 6 personas y los puestos abren; parecen datos de la cuenta de la auditoría. **Diferido como pregunta de producto:** FB-D-01 (calendario para Solo ve/Consulta). La consola en vivo es un componente de cliente: si le quitan el permiso con la pantalla abierta, conserva el aviso de acceso denegado.

### Auditorías de UX — cerradas, salvo decisiones de diseño (04/11/2026)

- Las correcciones de la auditoría de escritorio quedaron fusionadas en `main` ([#129](https://github.com/damianjure/cronounidos/pull/129)–[#136](https://github.com/damianjure/cronounidos/pull/136)); el [#125](https://github.com/damianjure/cronounidos/pull/125) se cerró porque ya estaba en `main`. Detalle en «En main / producción».
- El PR [#120](https://github.com/damianjure/cronounidos/pull/120) (`claude/app-audit-demo-plan-41x9wj`, auditoría de la app y plan de demo) sigue **pausado por decisión del propietario**: abierto, sin fusionar ni cerrar. Al retomarlo, traer `main` a la rama primero.
- **Decisiones de diseño sin tomar:** Inicio con 9 tarjetas; ubicación de «Tomar el control» en En vivo (no se pudo medir: la reunión local no estaba en curso); destino e ícono de «Mi espacio»; unificar el estilo de pestañas.
- **No verificado:** vista móvil de estos cambios, modo oscuro en las pantallas nuevas de M5/M6 y otros roles aparte de admin y visitante.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- PR 1.4–1.6, [#62](https://github.com/damianjure/cronounidos/pull/62)–[#64](https://github.com/damianjure/cronounidos/pull/64), y la reparación de la suite E2E autenticada, [#65](https://github.com/damianjure/cronounidos/pull/65), están fusionados (`2fc1464`). El check requerido `authenticated-local` pasaba en `main` al 01/11; hoy GitHub Actions está apagado (ver «Pendiente»). Ver [fase 1 completa](STATUS-HISTORIAL.md).
- Rediseño fases 2–5 ([#66](https://github.com/damianjure/cronounidos/pull/66), 89 commits, 02/11), densidad móvil A1–A3d ([#96](https://github.com/damianjure/cronounidos/pull/96)–[#101](https://github.com/damianjure/cronounidos/pull/101)), wireframes de alta fidelidad con la paleta «Papel y tinta» ([#102](https://github.com/damianjure/cronounidos/pull/102)), validación de rutas de recursos ([#103](https://github.com/damianjure/cronounidos/pull/103)), reparación de E2E ([#104](https://github.com/damianjure/cronounidos/pull/104)), pulido posterior al despliegue ([#105](https://github.com/damianjure/cronounidos/pull/105)), rendimiento del shell y de RLS ([#106](https://github.com/damianjure/cronounidos/pull/106), [#107](https://github.com/damianjure/cronounidos/pull/107)), igualación de la migración de canciones ([#108](https://github.com/damianjure/cronounidos/pull/108)) y el ícono de Google ([#110](https://github.com/damianjure/cronounidos/pull/110)): fusionados en `main` (`89f6292`, 03/11). Detalle en el [historial](STATUS-HISTORIAL.md).
- Limpieza e informe ([#111](https://github.com/damianjure/cronounidos/pull/111)): se quitaron `src/lib/domain.ts`, Schedule-X y otros 6 paquetes sin uso, 5 componentes de UI y `docs/design`, `.impeccable`, `.agents`, `odd/`, `qa/` y `design-system/`; se ordenaron `STATUS` y `DATABASE`; informe del proyecto. Fusionado en `main` (`3f7a31c`, 03/11).
- **Roles por equipo y área Programa** ([#121](https://github.com/damianjure/cronounidos/pull/121)), **pantalla de acceso denegado, títulos y paleta Everforest** ([#124](https://github.com/damianjure/cronounidos/pull/124)), **avisos del slice 13** ([#126](https://github.com/damianjure/cronounidos/pull/126)) y **docs ordenados con Prettier exigido** ([#112](https://github.com/damianjure/cronounidos/pull/112)): fusionados en `main` (03–04/11/2026). Detalle en el [historial](STATUS-HISTORIAL.md).
- **Correcciones de la auditoría UX de escritorio** ([#129](https://github.com/damianjure/cronounidos/pull/129)–[#133](https://github.com/damianjure/cronounidos/pull/133), [#134](https://github.com/damianjure/cronounidos/pull/134), [#135](https://github.com/damianjure/cronounidos/pull/135), [#136](https://github.com/damianjure/cronounidos/pull/136)): foco y estilo de «No puedo», contraste del borde de controles, botones de peligro, hueco del visitante, estados de cobertura y pills, `/mas` sin duplicar la barra lateral en escritorio, `aria-modal`, cierre unificado e íconos por tipo de bloque, filas de acceso y aviso previo de En vivo. Fusionados en `main` el 04/11/2026.
- **Perfil, foto, contraseñas e invitaciones** ([#113](https://github.com/damianjure/cronounidos/pull/113), [#116](https://github.com/damianjure/cronounidos/pull/116)–[#119](https://github.com/damianjure/cronounidos/pull/119), [#122](https://github.com/damianjure/cronounidos/pull/122), [#123](https://github.com/damianjure/cronounidos/pull/123) con la lista de pendientes): fusionados en `main` el 03–04/11/2026. Detalle en el [historial](STATUS-HISTORIAL.md).
- **Dependencias:** [#114](https://github.com/damianjure/cronounidos/pull/114) (lucide-react, PGlite y @types/node, versiones menores) fusionado el 04/11/2026 tras `npm run verify` completo en verde (lint, tipos, formato, tests, build, auditoría sin vulnerabilidades; Node 22 local). [#115](https://github.com/damianjure/cronounidos/pull/115) (ESLint 9 → 10) fusionado el mismo día, con la misma verificación completa en verde; quedó un aviso de npm, ver «Deuda técnica».
- **Base de datos:** el repositorio y el registro de producción (consultado en solo lectura el 04/11/2026) coinciden hasta `20261104100100_roles_programa_after_invitation`: todas las migraciones del repositorio figuran aplicadas, incluidas `20261103120000_profile_completion` y `20261104100000_invitation_preapproval` (esta última no la apliqué yo).
- Vercel despliega cada merge a `main` (`vercel.json` no lo desactiva). Los despliegues recientes figuraban listos y sin errores de ejecución; no se pudo abrir el sitio desde la sesión de trabajo (sin salida a internet).

## Pendiente

### Contraseñas, perfil e invitaciones (03–04/11/2026)

**Autorizaciones y acciones del propietario**
- [x] **Migración `20261104100000_invitation_preapproval`: ya está en el registro de producción** (junto con la `20261104100100_roles_programa_after_invitation` y las de «Roles por equipo»); **no la apliqué yo**: la aplicó otra persona o sesión. Verificado en solo lectura el 04/11/2026: funciones (`claim_my_invitation`, cancelar, renovar, las internas), estados permitidos con `cancelled`, columnas de vigencia, `claim_my_invitation` ejecutable solo por `authenticated`, funciones internas sin acceso externo, 0 invitaciones y 1 cuenta aprobada. **Falta:** probar la invitación de punta a punta (abajo).
- [ ] **Panel de Supabase del proyecto real** (no se aplica desde el repositorio; los nombres de las secciones pueden variar): pegar la plantilla `supabase/templates/invite.html` y el asunto «Te invitaron a Crono US» en «Invite user»; subir el vencimiento de los enlaces de un solo uso a **24 horas** (hoy suele ser 1 hora); activar el aviso de seguridad «Password changed» con `password_changed_notification.html` (no se sabe si el plan gratuito lo incluye); activar «Secure password change».
- [ ] **Revisar en el panel lo que no se pudo leer** (no hay herramienta): largo mínimo de contraseña, que las plantillas de «Confirm signup», «Invite user» y «Reset password» usen `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=…`, límites de envío y SMTP.

**Pruebas con cosas reales (hoy solo hay pruebas unitarias y de SQL)**
- [ ] **Invitar un Gmail propio y entrar con Google:** confirmar que Google une su identidad con la invitación todavía no aceptada y que queda habilitado sin un segundo paso (tras aplicar la migración). Probar también: correo distinto, invitación cancelada, vencida, rol Administrador (debe seguir esperando).
- [ ] **Mail de invitación real** en Gmail, Outlook y iPhone (vista previa, botón, enlace de respaldo, modo oscuro) y con un escáner (un GET previo al enlace no debe gastarlo). Vista previa generada: renderizada con la plantilla real.
- [ ] **Pantallas en vivo:** no se pudieron abrir `/ingresar`, `/registro`, `/recuperar`, `/confirmar-enlace`, `/cambiar-clave` ni `/completar-perfil` en producción desde la sesión de trabajo (sin salida a internet). Los despliegues de `main` (incluido el de #126) figuran listos y no hay errores de ejecución en las últimas 6 horas, pero conviene abrirlas una vez.
- [ ] **Alta con correo y contraseña de punta a punta**, recuperación de contraseña, «Cambiar contraseña» (con la actual, y «Agregar contraseña» desde Google) y aviso de cambio; la prueba humana «aceptación de invitación y cambio de contraseña» de `PRODUCCION-CHECKLIST.md` sigue sin tildar.
- [ ] **Foto:** subir una real (con correo y desde Google), que el administrador la vea en «Solicitudes» y en Inicio, y que otra persona no pueda leerla. Las políticas del almacenamiento no tienen prueba automática (PGlite no tiene `storage`). Probar «Quitar» y cambiar de formato.
- [ ] **E2E:** no se corrió ningún E2E de perfil, foto, contraseñas, enlaces, cambio de clave ni invitación (falta Supabase local con su buzón de pruebas). Dejar escritos y correr: alta → correo → ingreso; olvidé → enlace → clave nueva; enlace usado; clave débil o filtrada; invitación aceptada; cambio de clave cierra otras sesiones.
- [ ] El achicado de la foto en el navegador (512 px, sin EXIF) y la pantalla «Completá tus datos» en celular y escritorio, con lector de pantalla.

**Decisiones del propietario**
- [ ] **Texto de cada rol en el mail** (Responsable, Editor, Producción, Administrador, Integrante): están escritos a partir de los permisos reales de cada preset y hay que revisarlos. «Integrante» sigue siendo provisorio, y los presets de la invitación (`member`, `leader`, `editor`, `planner`, `admin`) **no coinciden** con los roles por área de la aplicación (Responsable / Colabora / Solo ve + Producción / Consulta / Admin): unificar.
- [ ] **«Renovar» no reenvía el mail:** extiende la vigencia de la invitación, pero el enlace del mail vence antes (24 h). Decidir si hace falta «Reenviar invitación» (nuevo correo con enlace nuevo).
- [ ] **Aviso al administrador cuando alguien entra con una invitación:** hoy solo queda registrado y se ve en Administración («Entró con la invitación el…»); no hay aviso en la campana ni por correo.
- [ ] **«Nombre visible» se pide dos veces** en el alta con correo (en el alta y en «Completá tus datos»): quitarlo del alta toca tests y E2E.
- [ ] **Cumpleaños:** se guarda la fecha completa (con año). Decidir si se pide solo día y mes. Y qué se hace con el dato (hoy solo lo ve el administrador en las solicitudes).
- [ ] **Captcha:** hoy no hay. Reconsiderar con más de unas 20 altas sin confirmar por día o un caso de correo de recuperación bloqueado por el cupo de envíos; el de Supabase es de todo el proyecto (ingreso, alta y recuperación).
- [ ] **Visita guiada de primera vez:** propuesta lista, sin construir ([PRIMERA-VISITA-GUIADA](producto/PRIMERA-VISITA-GUIADA-2026-11-03.md)); responder sus 4 preguntas.
- [ ] **Largo mínimo de contraseña 10:** decidido; contrastar con el texto original de NIST SP 800-63B-4 y OWASP (no se pudieron abrir desde la sesión) antes de darlo por cerrado.

**Deuda y límites conocidos**
- [ ] Los otros mails de Supabase (confirmar correo, recuperar contraseña) siguen con el texto básico: rediseñarlos como el de invitación.
- [ ] La foto de Google no se previsualiza en el formulario (la política de contenido solo permite imágenes de Supabase y de la propia app).
- [ ] La acción `provisionUser` de `administracion/actions.ts` puede estar sin uso desde que hay un solo formulario de alta: revisar y quitar.
- [ ] Las verificaciones locales corrieron con Node 22 y el proyecto espera 24.
- [ ] GitHub Actions sigue apagado: ninguno de estos PR tuvo CI en GitHub; la verificación fue local (`npm run verify` solo sobre el último, que contiene a los demás).

### Bloqueos y revisión

- **GitHub Actions apagado desde el 03/11/2026 (decisión del propietario).** Desde el 02/11 (última corrida verde: #458) los trabajos no recibían runner (`runner_id: 0`), también en `main`; la causa, de cupo o facturación de la cuenta, no se confirmó. Mientras esté apagado no hay verificación en los PR: `npm run check` y los E2E en local antes de fusionar, con el resultado en el PR ([CONTRIBUTING.md](../CONTRIBUTING.md), [DECISIONS](DECISIONS.md#github-actions-apagado--03112026)). El apagado lo informó el propietario; no se pudo comprobar desde la API. Detalle: [informe, H1](informes/INFORME-PROYECTO-2026-11-03.md#9-hallazgos).
- **Revisión humana de 3.1b, 3.4, 4.1 y 4.2** (marcados ⚠ en el plan): entraron a `main` dentro de [#66](https://github.com/damianjure/cronounidos/pull/66) (89 commits, título «docs(redesign)…») sin reviews registrados en GitHub.

### Sin verificar (el [historial](STATUS-HISTORIAL.md) dice qué se vio y qué no)

- **Con sesión real:** Inicio del admin (2.2), Cronograma (2.3), Confirmaciones (2.5), Puestos y Participantes (3.2), Mi área (3.3), Administración (3.4), consola en vivo (4.3), Pedidos, Repertorio y Feedback (5.4), Calendario (5.2), Configuración (5.3), Reportes y Diagnóstico (5.5), Más, Nueva reunión y Tipos (5.6). Solo hay tests unitarios; los E2E autenticados solo corrían en CI, que está apagado.
- **En dispositivo o pantalla:** modo claro y escritorio de A1/A2/A3; días con 2 o más reuniones y coberturas verde/roja (A2); nombres largos e invitados (A3a); guardado desde la barra fija y pestañas de la hoja (A3b); «Último cuarto», «Pasado de tiempo» y la vista escenario en proyector a 3 m (A3d, 4.1, 4.2); barra inferior real de 57 px y editor con 5 filas (fase 1 de wireframes); barra inferior a 375 px (1.5); PWA instalada.
- **Modo en vivo y roles:** «Ceder a», «Cerrar reunión», el aviso de feedback posterior, «Estirar 2 min» y «Cortar ya»; la pasada manual por rol (Consulta, Colabora, Producción).
- **Wireframes de alta fidelidad ([#102](https://github.com/damianjure/cronounidos/pull/102)):** falta la prueba e2e, la comparación visual antes/después y la decisión de entrega.
- **Paleta Everforest / carbón** (reemplaza a «Papel y tinta», PR #124; detalle en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md)): falta la revisión visual completa de todas las pantallas y el e2e en navegador.

### Decisiones del propietario

- 2.2 Inicio del admin: el plan dice «6 áreas sin responsable confirmado», pero `area_overview` no informa quién es responsable; hoy dice «N áreas pendientes».
- «Integrante» sigue siendo un nombre provisorio; retirar `viewer` de la base es una decisión aparte (3.3).
- 4.4: «Estirar 2 min», «Ir cerrando», «Cortar ya» y «Subir al escenario» solo envían texto; si «Estirar 2 min» debe sumar tiempo de verdad, es una función nueva.
- 3.4: la guardia del último admin es de la aplicación y no es atómica; cerrarlo exige un trigger (migración sin autorización).
- 1.6: la tercera causa de error del vivo («otra organización») exige un contrato nuevo ([fase 1 completa](STATUS-HISTORIAL.md)).
- A3b: mover el «⋯» junto a la «✕» y usar el nombre de la actividad como título exige tocar `DetailSheet`/`meeting-editor.tsx`; B2: la ayuda del editor queda siempre visible porque ocultarla exige persistir un «ya lo vio».

### Operación

- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; la suite de subruta sigue sin verificarse. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Auth de Supabase con «Leaked password protection» desactivado y copia del respaldo fuera de la Mac, anotados el 29/10 ([gates A/B](archivo/GATES-AB-PRODUCCION-2026-10-29.md)); no se verificó si siguen así.

### Deuda técnica e higiene

- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo ([Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44)). La paleta «Papel y tinta» ya está en `tokens.css`; la azul del PDF dejó de ser el plan.
- `meeting-editor.tsx` (1905 líneas), `live-console.tsx` (1122) y `globals.css` (4294) siguen sin partirse: cada componente es una sola función gigante. Plan, orden y red de seguridad: [REFACTOR-ARCHIVOS-GRANDES.md](REFACTOR-ARCHIVOS-GRANDES.md). Hoy no hay una rama abierta que lo cubra.
- Del [informe](informes/INFORME-PROYECTO-2026-11-03.md#9-hallazgos): H6 falta `ACCESS_REQUEST_ORG_SLUG` en `.env.example` (lo edita el propietario); H10 `main` sin protección de rama (con Actions apagado, confirmar que ninguna regla exija checks); H15 resuelto en lo que se autorizó.
- **ESLint 10 con un par incompatible declarado:** `eslint-plugin-import` (dentro de `eslint-config-next`) solo declara compatibilidad hasta ESLint 9; `npm ci` avisa «overriding peer dependency» pero instala, `npm run lint` pasa sin problemas y el build compila. Vigilar al actualizar `eslint-config-next`; si molesta, volver a ESLint 9 o esperar la actualización del plugin.
- Prettier se exige desde el 03/11/2026 (`npm run format:check` en el hook, en `check` y en `verify`); el reformateo masivo está en `.git-blame-ignore-revs`.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
- Después de fusionar CSS a mano, correr `npm run build`: los tests unitarios no compilan la hoja y una llave perdida en `globals.css` ya rompió el build (hoy lo cubre `tests/css-valid.test.ts`).
