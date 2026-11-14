# Pendientes: lo que falta construir o terminar

**Creado:** 12/11/2026. **Es el único lugar donde se lleva lo que falta.** Está ordenado: lo primero es lo próximo a terminar. Cuando algo se hace, se tacha acá y se anota en [STATUS.md](STATUS.md). Cuando aparece algo nuevo (en una revisión, en el uso real o en el acta), se agrega acá con su origen.

**Qué no reemplaza:** [STATUS.md](STATUS.md) sigue siendo el estado de lo hecho; [DECISIONS.md](DECISIONS.md), las decisiones; [PRD.md](PRD.md), el alcance. Los pendientes que hoy están sueltos en `STATUS.md` (por etapa) y en [REDISENO-PENDIENTES.md](REDISENO-PENDIENTES.md) se recogen acá; allá quedan como historia.

**Origen de la primera carga:** [UX-Y-PLAN-V2-2026-11-12](informes/UX-Y-PLAN-V2-2026-11-12.md) (revisión de UX, comparación del plan con el acta leída completa y cruce con código y base), más lo que ya figuraba en `STATUS.md`.

**Leyenda:** `[ ]` pendiente · `[~]` decidido, falta ejecutar · `[x]` hecho · **Sev.** es la severidad de la revisión de UX (0 a 4) · **Acta Lnnn** es la línea de [VERSION-2-ENTREGA-FINAL](VERSION-2-ENTREGA-FINAL.md).

---

## 0. Decisiones del propietario que desbloquean trabajo

Nada de esto se programa sin una respuesta.
- [x] **Modelo de invitación — decidido 12/11/2026:** aceptación por equipo siempre; entran directas Administración y Pastor. Declarado en «Reglas que cambian» del plan. **Falta:** el documento de tareas de E16.
- [x] **Alcance de lo que no se construyó — decidido 12/11/2026:** construir todo, por etapas. Orden confirmado en la sección 6 (E12 a E21); cada etapa abre su documento `odd/tasks/<etapa>.md`.
- [x] **Equipos «Stream» y «Sonido Stream» — decidido 12/11/2026:** los dos quedan; «Stream» pasa a llamarse «Transmisión». **Hecho en E17 T1 (13/11/2026) y aplicado a producción (migraciones de E17, 13/11/2026):** nombre visible «Transmisión»; no se hizo el ensayo previo en copia local con datos reales.
- [x] **«Propuestas» del plan — decididas 12/11/2026:** Pastor como acceso propio, confirmado. Notas: mecanismo propio como el acta (cambia la simplificación de la etapa 8). Suplente del vivo: se le ofrece el control y lo acepta (cambia «solo destacado»). Reflejado en el plan etapa 1 y en `DECISIONS.md` (E17 T12).
- [x] **«Propuestas» del plan:** resueltas el 12/11/2026 (ver arriba).
- [x] **Condición para decidir los diferidos:** «se decide cuando una reunión real lo necesite dos veces» (P18).
- [x] **«No quedan decisiones de producto abiertas»:** corregido en la sección 6 del plan.
- [ ] **Paleta y tarjeta oscura de énfasis.** El token está aprobado pero el propietario quiere ajustar el azul (`STATUS.md`); sin esto no se aplica.

## 1. Próximo a terminar: dejar usable lo que ya está en producción

Origen: revisión de UX en producción del 12/11/2026. Los dos de severidad 4 impiden usar la app con una cuenta nueva.

- [x] **Aplicar a producción la migración `20261119130000_ensure_my_person`** *(aplicada; comprobado el 13/11/2026 con `migration list --linked`)*. **Falta:** comprobar el vínculo entre cuenta y persona con una cuenta real. *(Sev. 4.)*
- [x] **«Tu persona en el directorio» sin callejón.** Si la lista está vacía, ofrecer crearla, no obligar a elegir. *(Sev. 4; Disponibilidad.)* **Hecho 12/11/2026 (E12 T1):** «Crear mi persona» para Administración con directorio vacío; salida para el resto.
- [x] **«Alta o invitación» crea la persona** o la busca antes de crear una nueva, en vez de dejar una cuenta sin persona. Quitar el nombre provisorio «Nueva persona». *(Sev. 4.)* **Hecho (E12 T3 y T4):** el alta de Personas ofrece «Usar esta persona» y el canje del enlace vincula por correo verificado y pide el nombre (`needs_name`). Migración `20261120090000` aplicada a producción el 13/11/2026.
- [x] **Personas con 0 personas:** no culpar a un permiso; ofrecer «Agregar persona». *(Sev. 3.)* **Hecho (E12 T2).**
- [x] **Una sola vía para invitar** (hoy «Invitar con acceso» en Personas y «Alta o invitación» en Administración). *(Sev. 2.)* **Hecho en Administración (E12 T3):** enlaza a Personas. Falta lo del panel del Responsable (abajo).
- [x] **Textos de aprobación que se contradicen:** unificar lo que dicen Administración, ingreso y alta sobre si «un líder aprueba» o la invitación entra directo; quitar el aviso repetido en la pantalla de alta. *(Sev. 3 y 1.)* **Hecho (E12 T5)** con el texto «Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta.»; **falta que el propietario lo valide.**
- [x] **Confirmación de publicar:** decir que la reunión aparece en la agenda pública; mostrar pendientes y destinatarios (pedido de la etapa 7, S3); explicar «No se avisará a nadie» cuando las personas asignadas no tienen cuenta. En el editor, «Publicar» hoy es el botón principal grande: revisar su jerarquía. *(Sev. 3, dos hallazgos.)* **Hecho (E12 T6):** agenda pública, causa de «No se avisará a nadie» y «Publicar» como botón secundario. Migración `20261120100000` aplicada a producción el 13/11/2026.
- [x] **Puestos:** «0 de 0 puestos requeridos confirmados» convive con responsables «Pendiente» en las actividades; que cobertura y asignaciones se lean como una sola cosa. *(Sev. 3.)* **Hecho (E12 T7).**
- [x] **Mi área** abre «Multimedia» sin explicar por qué ni dejar cambiar de área. *(Sev. 3.)* **Hecho (E12 T8).**
- [x] **Confirmaciones** promete «la vas a ver acá» a quien no tiene persona vinculada. *(Sev. 3; se resuelve al cerrar el vínculo.)* **Hecho (E12 T9).**
- [x] **«Primeros pasos»** debe incluir vincular la cuenta. *(Sev. 2.)* **Hecho (E12 T9)** para quien ve «Primeros pasos» (administradores).
- [ ] **Datos reales en el directorio.** Producción tiene 0 personas; sin ellas no hay asignaciones ni confirmaciones. *(Depende de la decisión del propietario sobre quién las carga.)*
- [x] **Aplicar a producción las migraciones de E12** *(aplicadas el 13/11/2026; ver STATUS «V2 E12 a E17 en producción»)* `20261120090000_member_link_person_lookup`, `20261120100000_summary_assigned_without_account` y `20261120110000_ensure_my_person_needs_name`, después de `20261119130000_ensure_my_person`. Pasaron por `rls-reviewer` sin bloqueantes; requieren el «sí» del propietario.
- [ ] **Panel «Invitar al equipo» del Responsable:** que reutilice el componente de Personas acotado a su equipo (P5; quedó fuera de E12 T3).
- [ ] **Retirar `provisionUser`** (`administracion/actions.ts`): ningún código lo usa, solo `tests/admin-provision.test.ts`. Acción de servidor exportada: decide el propietario.
- [ ] **«Primeros pasos» para quien no es administrador** (hoy solo lo ve quien tiene `onboarding_counts`). Decisión de producto; Inicio también lo toca E13.
- [ ] **Auditoría de E12 (12/11/2026, subagente de solo lectura): inconsistencias a resolver.**
  - ~~**Grave — «Sin nombre»**~~ **Corregido (12/11/2026, migración `20261120110000`, `rls-reviewer` sin bloqueantes):** `ensure_my_person` devuelve `needs_name` sin nombre y no crea persona; Disponibilidad lo explica. Migración aplicada a producción el 13/11/2026.
  - ~~**Orden de despliegue**~~ *(resuelto: las migraciones ya están en producción)*: «Crear mi persona» (T1) llama a `ensure_my_person`; sin la migración `20261119130000` en producción la llamada falla y el callejón sigue. Primero migraciones (con el «sí» del propietario), después fusión.
  - **Duplicados con P7:** si las cuentas abren Inicio antes de que se cargue el directorio real, cada una se crea su persona; al cargar después a las reales solo avisa el alta de Personas por nombre. Suposición, sin probar.
  - **Canje con correo repetido:** `redeem_member_link` cuenta filas de contacto sin `distinct` (`20261120090000`, línea 34); una persona con dos contactos del mismo correo no se encuentra y se crea otra. Suposición, sin probar.
  - ~~Mensaje de `crear_ambiguous`~~ **Corregido:** ahora dice «Pedile a Administración que la vincule».
  - **Concurrencia:** `d2d3993` solo prueba que el enlace se usa una vez; la carrera por correo con `pg_advisory_xact_lock` sigue sin probarse.
  - **Plan vs. realidad:** el plan §0.2 propone rama `fix/v2-e12-usable-produccion` y salir de `main` tras fusionar `fix/vinculo-cuenta-persona`; E12 salió de `docs/v2-etapas-12-21` (`feat/v2-e12-usable`). El reparto de archivos con E13 (§2) se queda corto: también chocan `puestos/page.tsx`, `mi-area/page.tsx`, `inicio/page.tsx`, `auth-form.tsx` y `cronograma/actions.ts`, y existe `integ/v2-e12-e13`.
  - **Faltó del plan:** `npm run verify` al cerrar y ampliar `unified-person.spec.ts` con «cuenta nueva sin persona → Disponibilidad».
  - **Tildes a medias:** «Una sola vía para invitar», «Primeros pasos» y «Vínculo… acta» están marcados `[x]` pero hechos en parte (el resto figura aparte).
  - **No hay «B2»** en el plan de etapas 12–21; lo más cercano es «B.2 L44/L671» del informe UX (vínculo cuenta↔persona), cubierto en `DECISIONS.md` y `V2-PLAN-ETAPA-1.md`, no en el acta.
- [ ] **Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`):** los E2E `flows.spec.ts:937` y `:1594` pasaron al repetirlos con el stack libre (las fallas de la corrida completa eran de la carpeta de artefactos de Playwright, no de la app). **Siguen sin verificar:** (`npm run test:concurrency` da 3/3 desde el 12/11/2026; la carrera por correo de T4 no está cubierta) verificación independiente de T4 aparte de `rls-reviewer`; casos de T4 sin probar (persona de otra organización o invitación viva de otra cuenta); estado de directorio vacío y aviso de duplicados en navegador (la cuenta de prueba recibió su persona sola, no se vio «Crear mi persona»). **Visto en navegador:** confirmación de publicar (agenda pública y «No se avisará a nadie»), «Publicar» como botón secundario, Administración que enlaza a Personas.

- [ ] **E16 · lo que queda anotado (13/11/2026, rama `claude/v2-e16-invitaciones-mixtas-acc5ed`):** (a) T1 hecha: en producción hay 0 invitaciones de equipo pendientes (13/11/2026); (b) decidido 13/11/2026: las solicitudes antiguas `requested_role='leader'` siguen dando Responsable directo al canjear; (c) `apply_access_additive` reescribe `granted_by` de los roles previos a quien da el acceso nuevo (ya ocurría; afecta auditoría); (d) la carrera aceptar/cancelar (`tests/concurrency/real-postgres.test.ts`) y el E2E `tests/e2e-auth/invitation-offers.spec.ts` están escritos pero **sin correr**: falta Docker; (e) decidido: el editor de accesos de Administración sigue subiendo niveles directo; (f) hecho: Inicio muestra el resultado de `?oferta=…` tras responder.

## 2. Defectos y pulido ya identificados

Origen: partes A, C y D del informe. Detalle y criterios de «hecho» en la Parte D.

- [x] **D1.** Fecha mínima en Buenos Aires, no en UTC, en 6 pantallas (`disponibilidad`, `disponibilidad/equipo`, `pedidos`, `repertorio`, `notas`, `ensayos`). Acta L1564. *(Hecho en E13 T1, 12/11/2026.)*
- [x] **D2.** Respuesta perdida al cancelar una reunión: comprobar el estado real antes de reintentar (`cancel-meeting-form.tsx`). Acta L2436. *(Hecho en E13 T2.)*
- [x] **D3.** El título del vivo «Falta cerrar la reunión» (`live-console.tsx:538`) con el motivo en un panel plegado (`STATUS.md:171`). *(E13 T3.)* **Separado de D3b:** el formulario de tareas permite elegir quién «cierra» sin tildarlo como asignado (`task-form.tsx:78-91`, acta L1562). *(E13 T12.)* *(Hecho en E13 T3; sin verificación visual.)*
- [x] **D4.** Dos cuentas con el mismo nombre visible (acta L2305): el selector del caso es «Ceder a…» del vivo (`live-console.tsx:1134-1140`, muestra solo el nombre de `live_control_candidates`); distinguirlas exige una migración *(E15 T9)*. En Administración el correo ya se ve *(E13 T4)*. *(E13 T4 resolvió Administración: el correo aparece junto al nombre cuando se repite. «Ceder a…» sigue pendiente en E15 T9.)* *(Hecho en E15 T9: «Ceder a…» muestra equipo y correo enmascarado.)*
- [x] **D5.** Avisos breves (toasts) donde el acta los pide: «Borrador creado», «Canción agregada», «Disponibilidad actualizada», «Cambios publicados», solo tras éxito. Acta §21.4 (L1838–1852). Hoy `sonner` solo está en el editor. «Letra copiada» hecho en E20 T9. *(Hecho en E13 T5 salvo «Letra copiada», que va con E20 T9.)*
- [x] **Nueva reunión:** «Tipo», «Plantilla» y «Serie» con una sola opción y sin atajo para crear; sacar «Zona horaria». No hay pantalla para crear tipos de reunión. *(Sev. 2 y 2.)* *(Hecho en E13 T6; «Tipo» y «Serie» sin atajo: la pantalla de tipos va en E19 T9.)*
- [x] **Editor:** «Programas paralelos» aparece arriba del título y de las actividades; moverlo. *(Sev. 2.)* *(Hecho en E13 T7.)*
- [x] **Vivo antes de iniciar:** el «10:00» enorme se lee como un reloj; achicar la hora planificada y destacar la real. *(Sev. 2.)* *(Hecho en E13 T8; sin verificación visual.)*
- [ ] **«Cargando la agenda»** queda en el árbol accesible tras cargar; comprobar con un lector de pantalla y corregir. *(Sev. 2.)* *(E13 T9 dejó una guardia de la estructura del esqueleto; falta la comprobación con lector de pantalla, E14 T6.)* *(12/11/2026: en navegador, tras cargar «Nueva reunión» ya no queda ningún nodo «Cargando» en el árbol; no reemplaza el lector de pantalla.)*
- [x] **Nombres «Mi…» y «Administración» repetido en Más;** alta que pide el nombre dos veces; ícono de cuenta que cambia entre iniciales y genérico. *(Sev. 2, 2 y 1.)* *(Hecho en E13 T10.)*
- [x] **Texto de cierre del vivo:** ya resuelto en el código (`live-console.tsx:1207-1215`, rama `allDone`); solo falta comprobarlo con prueba (E13 T11).
- [x] **`.button` sin variante:** ya resuelto; quedan solo dos usos aceptados (`DECISIONS.md:611`) y hay guardia `tests/button-variants.test.ts` (E13 T11 solo comprueba).
- [x] **Inicio «Nada pendiente»:** ya resuelto (`inicio/page.tsx:657-663` distingue `pendingAreas > 0`); E13 T11 lo comprueba.
- [x] **`/calendario` «Hoy»:** ya resuelto (`calendar-month.tsx:74`, `aria-label="Hoy, mes actual"`); E13 T11 lo comprueba.
- [x] **Texto perdido al fallar en Puestos** (acta L1566): resuelto en E13 T12 (tareas del área, «Agregar días», y en Puestos el motivo de «No disponible», el reemplazo y la excepción con `ActionForm`). *(Falta verlo en navegador; E2E corridos.)*
- [x] **No ofrecer «Cancelar reunión» si el vivo ya empezó** (visto en navegador el 12/11/2026): la lista consulta `meeting_live_state` y no muestra el botón cuando hay fila; el mensaje de la acción también se corrigió («Esta reunión ya empezó en vivo y no se puede cancelar»). Sin migración. **Hecho y visto en navegador:** la reunión con vivo iniciado conserva «Abrir editor» y «Modo en vivo», sin cancelar. *(Origen: repaso de E12+E13.)*
- [x] **Correr los E2E de E13** (`npm run test:e2e:auth:local`): corridos el 12/11/2026 contra el Supabase local (Colima); la suite completa dio 124 pasan, 20 omitidas y 10 fallas por specs desactualizados (`flows`, `ux-followup`, `ux-hardening`); corregidos, esos tres archivos pasan 36/36 en escritorio y móvil.
- [ ] **Ver en navegador lo de E13.** **Visto el 12/11/2026 (móvil, cuenta ficticia local):** «Nueva reunión» sin selectores mudos ni zona horaria (T6), aviso «Borrador creado» (T5), «Programas paralelos» al final del editor (T7), título «Falta cerrar la reunión» con la nota del control visible para quien cierra (T3), hora real grande y planificada chica antes de iniciar (T8), «Mi equipo», «Ajustes» e «Inicio» en Más (T10). **Falta:** el título del vivo para quien no puede cerrar (necesita una segunda cuenta), los avisos «Canción agregada» y «Disponibilidad actualizada» (T5), el avatar sin parpadeo (T10), el aspecto en claro y en escritorio, y «Mi equipo» con áreas. *(Origen: E13.)*
- [ ] **Ver en navegador y E2E de E15 (T3 a T10).** Interrumpir y reanudar, cesión con aceptación, facultad del Integrante («Ya no tenés el control»), «Cerrar jornada», aviso y «Aplicar cambios», panel «Enviar cambios al vivo» en el editor: solo tienen pruebas de base de datos y de marcado estático. *(Origen: E15 T3 a T10; T11 solo probó las carreras en Postgres real.)*
- [ ] **E15 T9, límites conocidos.** La cuenta regresiva de la cesión se actualiza con el sondeo de la consola (no corre sola); un Responsable de otro equipo recibe el control por oferta pero no puede tomarlo directo; el correo enmascarado se muestra a quien opera el vivo. *(Origen: E15 T9.)*
- [ ] **E15 T8, límites conocidos.** desactivar la membresía o el equipo de Programa no quita el control al instante (se pierde a los 30 s sin señal); un Integrante con `assign`+`confirm` puede confirmarse a sí mismo (decisión de producto). *(Origen: revisión de E15 T8.)*
- [ ] **E15 T10, límite conocido.** Al perder la confirmación el control queda libre; el suplente no tiene ventana exclusiva (solo la hay por silencio) y puede tomarlo si está confirmado, igual que Administración y Responsable de Programa. Decidir si hace falta ofrecérselo con ventana propia. *(Origen: E15 T10.)*
- [ ] **E15 T6/T7, límites conocidos.** Un cambio solo del título, fecha u hora de la reunión no cuenta como diferencia al enviar; las ejecuciones de actividades quitadas quedan con la revisión vieja; los nombres de actividades del resumen los ve quien tiene `operate_live`; aplicar sube `meetings.version` (un editor abierto verá conflicto de versión); «Jornada interrumpida» no aparece en Inicio (usa el resumen público). *(Origen: revisiones de E15 T4 a T6.)*

## 3. Lo que el acta pide y hoy falta o está a medias

Origen: partes B y C. Ordenado por cuánto afecta al uso de los domingos. Cada ítem pasa a «Queda para después» o se construye según la decisión de la sección 0.

**Primero (afecta al uso real):**

- [x] **Interrumpir y reanudar la jornada en vivo** (acta L2036–2052). *Hecho en E15 T3–T5; sin verlo en navegador.* Solo Administración o Responsable de Programa.
- [x] **Cierre del vivo completo** *(hecho en E15 T2)*: avisar la actividad en curso al cerrar y registrar quién cerró (L207–213, 1177).
- [x] **Cambios durante el vivo** *(hecho en E15 T6–T7)*: aplicar, agrupar y ver historial (L1059–1116).
- [x] **Suspensión y eliminación de cuenta** *(hecho en E17 T7–T8 y P11; sin verlo en navegador)* (L959–963).
- [x] **Retirar un equipo invitado ya aceptado** (L1636–1646). *Hecho en E18 T11.*
- [x] **Invitación a varios equipos con aceptar o rechazar por equipo** *(hecho en E16)*; cancelar por equipo; aviso a quien invitó e historial** (L645, 659, 661–665), según lo que se decida en la sección 0.
- [x] **Vínculo cuenta↔persona:** definirlo por escrito en el acta y en el plan (hoy ninguno lo hace) y dejarlo en `DECISIONS.md`. **Hecho en `DECISIONS.md` y en el plan de la etapa 1 (E12 T10, 12/11/2026); falta el acta, que no lo define.**

**Después:**

- [x] **Feedback completo** *(hecho en E20 T1–T4; sin pantalla en navegador)*: «Enviar una observación», menciones con `@`, participación parcial y su corrección (L237–265). Hoy solo existe el feedback de V1 a los 10 minutos.
- [x] **Repertorio y letras** *(hecho en E20 T5–T9)*: lectura para Sonido y Sonido Stream desde la carga, repertorio previo y propagación de correcciones de letra con aviso (L128–132, 1686–1702, 1727–1751).
- [ ] **Editor del cronograma** *(E19, sin construir)*: «agregar aquí» entre actividades y deslizar para borrar (L1920–1934, 2098). Arrastrar ya existe.
- [x] **Tareas V2** *(hecho en E18 T2–T4, T12–T13)*: «No puedo hacerla», «Necesita responsable», recordatorios y plazos relativos de plantilla (L675–722, 2141–2147, 2199–2201).
- [ ] **Partes como plantilla** *(E19, sin construir)* (L2137–2139).
- [x] **Asignación** *(hecho en E18 T5–T9; la pantalla de función principal del Responsable sigue sin conectar, ver «Pendientes que dejó E18»)*: función principal y asignación automática; cruces de horario y reemplazo en vivo; reuniones idénticas (L746–790, 2100, 2105).
- [x] **Disponibilidad que no cargó** *(hecho en E18 T10; falta advertir al publicar)*: poder crear y publicar con advertencia, y nota persistente (L1790–1796).
- [ ] **Reuniones habituales, bases de reunión y series** *(E19, sin construir)*: nombre, unificación (L1614–1628, 1676–1684, 1768–1796). Hoy solo hay semanas repetidas, de 2 a 12 fechas.
- [x] **Equipos:** sucesión de Responsable, autonomía y desactivación de facultades al salir (L82–90); historial de facultades (L80); directorio para Integrantes (L92); Responsable de participación por reunión (L802, 921). **Hecho en E17 (13/11/2026, fusionada en `main` y aplicada a producción; sin verlo en navegador).** Quedan, anotados al construir:
  - [x] **Aplicar las migraciones `20261123…` a producción:** hecho el 13/11/2026. **No se hizo** el ensayo previo en copia local con Docker de T1 (renombre) ni de T8 (estado de cuentas) sobre datos existentes.
  - [x] **P11 resuelta (13/11/2026):** al eliminar una cuenta se bloquea el ingreso, se quitan identidades y se borran los datos de perfil; persona e historial se conservan. Hecho en la migración `20261128100000` (aplicada a producción el 13/11/2026). Quedan: [ ] ensayarla contra Auth real (ya está aplicada); [ ] decidir qué hacer con `auth.users.email`/`raw_user_meta_data` (hoy intactos) y con el archivo de la foto en Storage (queda sin referencia: SQL no puede borrarlo); [ ] la persona sigue enlazada a la cuenta eliminada (`profiles.person_id` único): decidir si hace falta desvincularla para reusar la persona con otra cuenta; [ ] la guarda de perfil también frena un cambio de correo en `auth.users` de una cuenta eliminada, y se decide por membresías (no por el ban): una membresía nueva posterior reabriría escrituras de perfil (inocuo: sigue baneada).
  - [ ] **E17 T3:** dos nombramientos simultáneos de Responsable hacen fallar al segundo por unicidad; el editor de Administración nombra sin aceptación; las propuestas no vencen.
  - [ ] **E17 T7:** un Responsable puede confirmar por una cuenta suspendida; las asignaciones creadas durante la suspensión no se marcan; falta una marca visible «para revisión» en Puestos.
  - [ ] **E17 T8:** el mensaje de invitaciones a una cuenta eliminada es genérico (`Account deleted`); falta mostrar «cuenta eliminada» al ingresar (hoy cae en «esperando aprobación»).
  - [ ] **E17 T9–T10:** los avisos de nota anteriores a la migración no llevan `noteId` y no se retiran; quien se suma por primera vez a un equipo lee las notas anteriores; un cambio de `team_id` por UPDATE no corta el acceso; las asignaciones con equipo derivado de la posición no registran el evento de confirmación.
  - [ ] **E17 T11:** si quien fue elegido pasa a «no puedo» y vuelve a «puedo», reaparece como elegido; falta probar ensayos privados y reuniones terminadas; sin pantalla en navegador.
  - [ ] **E17, diagramas de la sección 11 del acta (11.1–11.17):** el acta no está en el repositorio; falta redibujarlos según el plan §3 («Desactualizaciones de los diagramas»: Responsable de Programa gestiona solo equipos creados por Programa o autorizados; Responsable de equipo con lectura del borrador y ensayos; Integrante con facultades individuales; nombre «Transmisión»). En `docs/ROLES-V2.md` solo se tocó la fila de notas.
  - [ ] **E17, verlo en navegador y en móvil:** ninguna pantalla nueva se vio corriendo (propuesta de Responsable, historial de facultades, retirar Integrante, «Eliminar cuenta», selector de Responsable de participación, «Falta elegir responsable» en Puestos y Resumen); falta también el E2E de cada una.
  - [ ] **E17, carreras reales:** aceptar frente a nuevo nombramiento (T3), suspender mientras se confirma (T7), salir y volver con respuestas en curso (T9–T10): sin prueba concurrente porque Docker está apagado.
  - [ ] **E17, verificación independiente:** corrió en T3, T7, T8 y T9; T10 y T11 solo pasaron por `rls-reviewer` (el plan no pedía más).
  - [ ] **Orden de migraciones entre ramas:** las `20261123…` de E17 van después de las de E15 (`20261121…`) y de E16 (`20261122…`). E17 redefinió `save_member_access`, `private.account_status_changed`, `private.note_readers` y `public.reply_team_note`; si E15 o E16 las tocan de nuevo hay que reconciliar al fusionar.
- [x] **Solicitud para unirse con nota** *(hecho en E16)*; Responsable que pide sumar a otro equipo; apodo; Web Share para invitar** (L631–655).
- [ ] **Historial de acciones; retención y eliminación de datos** *(E21, sin construir)* (L1156, 2193–2195).
- [x] **Facultad de vivo del Integrante de Programa** *(hecho en E15 T8–T9)* y cesión del control (L179–181, 1429–1447).
- [ ] **Calendario «Reunión de equipo · [equipo]»** *(E19, sin construir)* (L1664).
- [ ] **Plan de reversión de la migración** *(E21, sin construir)* y validación integral (L2596, 2653, 2625–2637).

### Pendientes que dejó E18 (13/11/2026)

- [ ] **Confirmar el corte de 24 h** (T4) con el acta L804–808: hoy una reunión que empieza en menos de 24 h no recibe un recordatorio nuevo de «confirmá tu asignación».
- [ ] **Pantalla para resolver una asignación «en revisión»** tras restaurar una tarea (`review_pending`): hoy editar la tarea la reemplaza; el directorio de Integrante (`20261123130000`) todavía cuenta esa asignación.
- [ ] **`set_area_task_done` sin lock ni guarda de estado:** una tarea cancelada en paralelo puede quedar hecha (se corrige al reactivar).
- [ ] **`open_meeting` impide eliminar o restaurar tareas** en reuniones finalizadas o canceladas: confirmar si es lo deseado.
- [ ] **Reemplazo en vivo:** con la reunión interrumpida no se puede cancelar ni volver; no se avisa a la persona original al aceptar o cancelar; falta el aviso en la consola en vivo (hoy solo Puestos y Confirmaciones).
- [ ] **Función principal:** pantalla del Responsable (`team-functions-form.tsx`) sin conectar; `set_primary_function` no exige persona activa; `updated_by` legible por quien ve el equipo; la asignación automática puede tomar reuniones en borrador.
- [ ] **Advertir al publicar** con disponibilidad sin cargar (T10): hoy solo hay nota persistente y «Reintentar carga» en Puestos.
- [ ] **Pruebas que faltan:** concurrencia real (aceptar contra cancelar, cancelar contra reactivar, dos personas con «puedo» sobre un puesto), lectura de `rehearsal_invitation_events` por rol, retiro con persona asignada por otro equipo; recorrido en navegador de todas las pantallas nuevas.
- [x] **Aplicar las migraciones `20261124…` a producción:** aplicadas (propietario, 13/11/2026; ledger 258/258).

## 4. Verificación que falta

### E2E completo del 13/11/2026: fallos contra la línea base (E14: 0 fallas)

Los 9 fallan igual en `main` y en la rama de E19, y vuelven a fallar al repetirlos solos. Ninguno estaba en la línea base de E14.

- [x] **E2E-1 · `flows.spec.ts:937` «Sprint 3» (escritorio y móvil).** No aparece el texto «Todo confirmado.» (línea 1168). Posible origen: E18 T14 (confirmar actividades por separado) cambió el texto o el flujo. **Resuelto (rama `fix/confirmado-invitaciones`)**: la pantalla es correcta. Desde E18 T14 la persona confirma la reunión una vez y responde aparte cada actividad específica, así que el spec dejaba «Actividad de prueba» pendiente y el líder veía «1 pendiente» en vez de «Todo confirmado.». El spec ahora también responde la actividad. Verificado en escritorio y móvil (repetido 2 veces).
- [x] **E2E-2 · `invitation-offers.spec.ts:28` (escritorio y móvil).** No aparece el encabezado «Te invitaron a 2 equipos». Origen probable: E16 (el spec nunca se había corrido: ver E16 (d)). **Resuelto (rama `fix/confirmado-invitaciones`)**: la pantalla es correcta; el spec sembraba al invitado sin `profile_completed_at`, y la regla de primera entrada lo manda a «Completá tus datos» antes de Inicio. Además el helper `sql()` no usaba `-q` y mezclaba etiquetas de `psql` («INSERT 0 1») con los ids sembrados. Verificado en escritorio y móvil (repetido 2 veces).
- [x] **E2E-3 · `swaps.spec.ts:25` (escritorio y móvil).** No se encuentra el aviso «Sin leer: … pidió un cambio con …» para «Aprobar cambio». En el servidor aparece «No se pudieron cargar tus avisos.» (`avisos/page.tsx:65` y `:79`) durante la corrida: **puede ser un defecto real de `/avisos`**, no solo un spec viejo. **Resuelto (rama `fix/avisos-tipos-desconocidos`)**: era un defecto real; el enum `noticeKind` de la app no tenía `feedback_mention`, `meeting_observation`, `lyrics_updated` ni `lyrics_review_pending` (los emiten E20/observaciones/letras) y un solo aviso desconocido hacía fallar la validación de toda la lista. Se agregaron con texto y enlace, y una prueba compara el enum de la base (migraciones) con el de la app. Verificado: `swaps.spec.ts` y `availability.spec.ts` en verde (escritorio y móvil).
- [x] **E2E-4 · `availability.spec.ts:26` (móvil).** No aparece el aviso «Sin leer: … respondió que no puede». Misma sospecha que E2E-3: misma causa, resuelto con E2E-3.
- [x] **E2E-5 · `flows.spec.ts:383` y `:522` (móvil).** Tras «Crear borrador» la URL se queda en `/cronograma/nueva` y no llega a `/cronograma/<id>`. Revisar si es el spec (E13 T6, Nueva reunión) o un defecto al crear la reunión. **Resuelto (rama `fix/crear-borrador`)**: no era un defecto de la acción sino el spec: usaba fechas fijas (2026-11-15 a 18, 10:00) y Nueva reunión rechaza a propósito una reunión con el mismo inicio que otra («Ya hay una reunión con el mismo inicio», E13), así que chocaba con lo que dejaban corridas previas y el otro proyecto. El spec ahora usa un día propio por corrida. Verificado: 8 de 8 con `--repeat-each=2` en escritorio y móvil (antes 10 de 12 fallaban al repetir).
- [x] **E2E-6 · Rama E19: `demo/editor-desktop.spec.ts:23`, `:209`, `:320` (escritorio).** «Agregar aquí» agrega filas `li.editor-insert-row` dentro de `.editor-timeline` y los specs cuentan 7 filas donde esperaban 4; en el arrastre con teclado el destino cae sobre una fila de inserción. Decidir si el spec debe ignorar esas filas o si la fila de inserción rompe el orden por teclado (accesibilidad). **Resuelto (rama `fix/e19-editor-insert-rows`, sobre la de E19)**: era el spec; el arrastre usa solo los bloques como destinos y una prueba nueva de arrastre con teclado cruza las filas de inserción y cae en un bloque. Los specs cuentan solo `li:not(.editor-insert-row)`. Verificado: 12 de 12 en escritorio.
- [x] **E2E-7 · Reproducir con la base limpia.** La base local arrastra datos del recorrido y migraciones de E19 que `main` no tiene; confirmar los fallos en un Postgres recién armado antes de corregir. **Cerrado con limitación**: sin `supabase db reset` no se pudo armar una base recién creada; cada familia se verificó sobre la base local actual (migraciones de `main` + E19, datos del recorrido) y el contenido de los fallos (E2E-1, E2E-2, E2E-5, E2E-6) se explica por specs viejos o fechas fijas, no por esos datos. E2E-3/E2E-4 eran un defecto real que dependía de que existieran avisos de feedback/observaciones en la base. Una corrida completa sobre una base limpia sigue sin hacerse.

Casi todo lo hecho de V2 figura en `STATUS.md` como «no verificado en navegador ni E2E».

- [ ] **Recorridos con datos de prueba:** armar y publicar, asignar y confirmar, y el vivo. Los prepara la sesión de datos de prueba; no se iniciaron ni se cerraron en producción. *(12/11/2026, E14 parcial: línea base y 134 E2E en verde, recorridos armar/publicar/cancelar/vivo hechos con una cuenta; vivo con segunda cuenta y asignar/confirmar hechos a mano; T8 (producción, solo lectura) hecho; sin red y sin controlador recorridos; faltan VoiceOver y Google real. Informe: `docs/informes/RECORRIDOS-V2-2026-11-12.md`.)*
- [x] **Pulido hallado en E14 (Sev. 3).** *(Origen: `docs/informes/RECORRIDOS-V2-2026-11-12.md`; corregido el 13/11/2026 sobre `integ/v2-e12-e13`, cada regla con su prueba en rojo primero; sin verlo en navegador.)* «Borrador · hay versión publicada» ahora dice «Publicada · sin cambios pendientes» cuando el borrador no difiere de lo publicado; «Suplente del control» ya no repite a la persona elegida; «394 h adelantado» pasa a «Planificada para otro día» desde 24 h de diferencia; el runner `scripts/run-auth-e2e-local.mjs` pasa a Playwright los specs y opciones que se le dan (`npm run test:e2e:auth:local -- <spec> -g <texto>`). «Confirmo»/«No puedo» de Inicio: ver el ítem siguiente (ahora responden desde Inicio; «Ver y confirmar» queda como respaldo).
- [x] **Confirmar y rechazar desde Inicio** sin abrir Confirmaciones. **Hecho 13/11/2026 (decisión del propietario: «Sí, construirlo»):** «Confirmo» y «No puedo» (con motivo) responden con la misma acción y las mismas comprobaciones que Confirmaciones y vuelven a Inicio; si no se pueden leer las asignaciones propias quedan los enlaces «Ver y confirmar». Con prueba en rojo primero; **sin verlo en navegador ni E2E.**
- [ ] **Activar «protección contra contraseñas filtradas»** en Supabase (Authentication) de producción; y pedir a `rls-reviewer` que confirme que las 189 funciones `SECURITY DEFINER` invocables por cuentas ingresadas verifican permisos. *(Origen: E14 T8, asesor de seguridad.)*
- [ ] **Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14):** prueba que llame a cada función `SECURITY DEFINER` con una cuenta de otra organización; confirmar que `get_meeting_confirmations` puede devolver el estado de otras personas a cualquier miembro; validar `p_person` en `justify_unavailable_assignment`; no usar `rehearsal_ok` como única guarda. Sin gravedad alta ni media. *(Origen: E14 T8.)*
- [x] **Aplicar a producción las 3 migraciones de E12** *(aplicadas el 13/11/2026)* (`20261119130000`, `20261120090000`, `20261120100000`) con «sí» del propietario. *(Origen: E14 T8, único desfase.)*
- [ ] **Runner E2E ignora specs:** `scripts/run-auth-e2e-local.mjs` corre siempre toda la suite aunque se le pasen archivos. *(Origen: E14 T1.)*
- [ ] **E2E y navegador real** de las etapas 1 (S4, S6), 6 (`mio-mi-equipo.spec.ts`) y siguientes.
- [ ] **Recorrido en navegador y E2E de E15 a E20 y P11** (13/11/2026): ninguna de sus pantallas se vio con sesión ni tiene E2E nuevo (aceptar o rechazar por equipo, interrumpir y reanudar, «No puedo hacerla», recordatorios, función principal, observaciones y menciones, «Eliminar cuenta»).
- [ ] **Pruebas de integración de lectura de `area_tasks`** (sugerido por la revisión de acceso de la etapa 6).
- [ ] **Google real:** probar el ingreso con Google en un Supabase de prueba exclusivo (pasos en `STATUS.md` y [GOOGLE-AUTH.md](GOOGLE-AUTH.md)).
- [x] **Brecha de despliegue:** cerrada el 12/11 (`STATUS.md:31`); E14 T8 solo lo confirma.
- [ ] **Datos y volumen reales de producción.**
- [ ] **Control del vivo sin red** (S7 de la etapa 1): comprobar en el código y el navegador; el cruce solo leyó el plan.
- [ ] **Lector de pantalla** sobre las pantallas con «Cargando…».

## 5. Documentos que hay que poner al día

- [x] **Plan de la etapa 1, «Reglas que cambian»:** hecho el 12/11/2026. Se agregaron el modelo de invitación (con Administración y Pastor directos), el suplente del vivo, la agenda pública sin serie y la fecha de la decisión del cambio de horario (11/11/2026). También se corrigió «No quedan decisiones de producto abiertas» en su §6.
- [x] **Plan, «Queda para después»:** hecho el 12/11/2026. (a) De la sección 3 quedan sin construir el borrado del historial (P16) y los plazos de retención de contenido (P17): agregados. (b) Retirar un equipo invitado con el ensayo en vivo (etapa 5, P9): agregado. Ceder el control a un Responsable de equipo (etapa 10) ya no es diferido: lo construye E15 T9 con aceptación (P15), y así se aclara. La lista final se revisa al cerrar E21 (T7).
- [x] **`DECISIONS.md`, Google OAuth:** la entrada del 11/11/2026 ya existe (`DECISIONS.md:640-642`); no hay nada que hacer.
- [ ] **`DECISIONS.md`:** anotar el pedido de toasts del acta §21.4 con su alcance.
- [ ] **Diagramas de la sección 11 del acta:** redibujar según lo avisa el plan (§3).
- [ ] **Interruptores por equipo retirados sin conversión** (etapa 2): confirmar que las facultades del único Integrante se dieron a mano después del cambio; hoy no hay registro de que se hizo.
- [ ] **`STATUS.md`:** pasar a este archivo los «Pendiente para después» sueltos por etapa, y dejar solo el enlace.

---

## 6. Orden de las etapas (confirmado el 12/11/2026)

Sigue la decisión «construir todo, por etapas». Continúa la numeración del [plan](V2-PLAN-ETAPA-1.md), que llega hasta la 11. Cada etapa abre su documento `odd/tasks/<etapa>.md`, rama propia y commits por unidad. El criterio de orden: primero lo que impide usar la app, después lo que afecta al domingo, después lo que depende de lo anterior.

| Etapa | Contenido (origen) | Depende de | Riesgo | En paralelo con |
| --- | --- | --- | --- | --- |
| **E12 · Usable en producción** | Sección 1: vínculo cuenta–persona aplicado, alta que crea o busca la persona, Personas vacía, una sola vía para invitar, textos de aprobación, confirmación de publicar, Puestos, Mi área, «Primeros pasos». | Nada. Hay que aplicar la migración `ensure_my_person` (requiere tu «sí»). | Alto en la migración; medio en las pantallas | E13 |
| **E13 · Defectos y pulido** | Sección 2: D1 a D5 y los hallazgos de severidad 2 y 1. | Nada | Bajo | E12 (cuidar que no toquen las mismas pantallas) |
| **E14 · Recorridos con datos de prueba** | Sección 4: armar y publicar, asignar y confirmar, y el vivo, con los datos de prueba. Su resultado puede agregar tareas. | Datos de prueba (los prepara otra sesión) y E12 | Bajo (solo mira) | E13 |
| **E15 · Vivo completo** | Interrumpir y reanudar; cierre con actividad en curso y registro de quién cerró; cambios durante el vivo (aplicar, agrupar, historial); facultad de vivo del Integrante de Programa y cesión del control. | La base de relevo de la etapa 10 (ya hecha) | Alto: cambia el contrato del vivo | E16 |
| **E16 · Invitaciones: modelo mixto** | Frontera entre acceso directo y aceptación; aceptar o rechazar por equipo; cancelar por equipo; aviso a quien invitó e historial; solicitud con nota; Responsable que pide sumar a otro equipo; apodo y Web Share. | E12 (el vínculo) y la decisión de la frontera | Alto: puerta de entrada | E15 |
| **E17 · Cuentas y equipos** | Sucesión de Responsable y autonomía de equipo; historial de facultades; directorio para Integrantes; suspensión y eliminación de cuenta; Responsable de participación por reunión; nombres de los equipos Stream. | E16 | Alto: permisos y datos | — |
| **E18 · Tareas y asignación** | Tareas V2 («No puedo hacerla», «Necesita responsable», recordatorios); función principal y asignación automática; cruces de horario, reemplazo y reuniones idénticas; disponibilidad que no cargó; retirar un equipo invitado ya aceptado. | E17 (facultades) | Medio a alto | — |
| **E19 · Editor, plantillas y series** | Insertar entre actividades y deslizar para borrar; partes como plantilla; tareas de plantilla con plazo relativo; reuniones habituales, bases y series; creación de reunión; calendario de equipo. | E18 (plazos de tareas) | Medio | — |
| **E20 · Feedback y repertorio** | Feedback completo (observación, `@`, participación parcial); repertorio previo; lectura de canciones para Sonido y Sonido Stream; cambios de letra con aviso. | E15 (el cierre del vivo) | Medio | E19 |
| **E21 · Historial, retención y cierre** | Historial de acciones; retención y eliminación de datos; plan de reversión; validación integral (hitos 0 y 10 del acta). | Todas | Medio | — |

**Por qué este orden:**
- E12 y E13 primero porque sin ellas una cuenta nueva no puede usar la app.
- E15 antes que las invitaciones porque el vivo es lo que más importa el domingo, y no depende de las otras.
- E16 y E17 van en ese orden: los permisos del equipo se apoyan en cómo entra la persona.
- E18 y E19 al final del grueso porque dependen de las facultades y dejan los cambios de modelo de menor uso para después.
- E14 corre apenas haya datos de prueba y puede reordenar todo lo que sigue.

**Para que dos sesiones no se pisen:** E12 y E13 tocan pantallas parecidas, y E15 y E16 tocan `supabase/`. Si van en paralelo, cada una con rama y carpeta propias, y las migraciones con timestamps que no choquen.

**Confirmado el 12/11/2026:** el orden, la numeración E12 a E21 (los recorridos con datos de prueba son la E14, que no se programa: solo verifica) y las decisiones de abajo.

---

**Decisiones que fijan el contenido de las etapas (12/11/2026):**

- **E16 · Invitaciones:** aceptación por equipo siempre. Entran directas la invitación a Administración y la invitación a Pastor (P2). Es lo más cercano al acta (L661–670) salvo esas dos excepciones. Queda por declarar en «Reglas que cambian» del plan.
- **E17 · Cuentas y equipos:** «Stream» pasa a llamarse **Transmisión** (video y cámaras) y «Sonido Stream» sigue (audio de la transmisión). La clave interna `stream` no cambia; solo el nombre visible.
- **Notas (se rehace en E17):** mecanismo propio como el acta: se registra quién pierde y quién recupera acceso al cambiar su equipo o su confirmación; al volver a un equipo no se recuperan las notas. Es alto riesgo (contenido privado). Reemplaza la «simplificación» de la etapa 8.
- **Suplente del vivo (E15):** al perder la señal el titular, se le **ofrece** el control al suplente y lo acepta con un toque, con ventana exclusiva de 30 s más (60 s desde la última señal; duración confirmada el 12/11/2026). Si no responde, lo puede tomar cualquier persona autorizada.
- **Pastor como acceso propio:** se confirma tal como está construido.

## 7. Cómo construirlo

El plan detallado de las etapas E12 a E21 está en [V2-PLAN-ETAPAS-12-21](V2-PLAN-ETAPAS-12-21.md): 107 tareas activas (eran 105: E18 pasa de 12 a 15 por P10 y E21 de 7 a 6 por P16), con archivos reales a tocar, pruebas, riesgo, dependencias y la matriz que lleva cada hallazgo del informe a su etapa (sección 13). La lista de archivos por etapa está en su sección 14; los cambios que obliga a otros documentos, en la 15.

- [x] **Preguntas abiertas del plan (sección 16): P1 a P20 respondidas el 12/11/2026.** Respuestas abajo. Reflejadas el 12/11/2026 en el plan de las etapas (cada etapa, §13–§15 y §16, ahora «Decisiones tomadas»), en el plan etapa 1 («Reglas que cambian», «Queda para después» y §6) y en `DECISIONS.md` (seis entradas del 12/11/2026).
- [ ] **Confirmar las 19 rutas «a confirmar»** del plan al abrir cada etapa.
- [x] **Corregir el informe:** hecho el 12/11/2026 en las secciones 2, 4 y 5 de este archivo y en las partes C y D del informe (correcciones de la sección 1 del plan).

**Respuestas del 12/11/2026 (P1 a P20):**

| # | Decisión | Efecto |
| :-: | --- | --- |
| P1 | Se eligió «sin ventana exclusiva», pero al resolver el choque quedó la regla «se le ofrece y acepta» | Vale el ofrecimiento al suplente con ventana exclusiva de 30 s más (60 s desde la última señal): duración confirmada por el propietario el 12/11/2026 (E15 T1). |
| P2 | La invitación a Pastor entra directa (confirmado dos veces) | Se suma a Administración como excepción al «aceptación siempre» (E16). |
| P3 | No se conservan «Otorgar acceso por correo» ni el aumento directo de nivel para equipos | Aceptación por equipo siempre, también para subir de Integrante a Responsable; bajar o sacar de un equipo se aplica directo con aviso (E16 T7). |
| P4 | Las invitaciones pendientes se convierten en ofertas a aceptar | Conservan su vigencia original; antes se cuenta cuántas hay, con consulta de solo lectura que requiere tu «sí» (E16 T1–T2). |
| P5 | La única vía para invitar es Personas | «Agregar persona» → «Invitar con acceso»; el panel del Responsable reutiliza el componente; Administración enlaza a Personas (E12 T3). |
| P6 | Pedir el nombre antes de canjear el enlace | Sin nombre en el perfil, se lleva a «Completá tus datos» (`needs_name`) en vez de crear «Nueva persona» (E12 T4). |
| P7 | Vos o Administración cargan el directorio, después de E12 | Por la pantalla de Personas; E14 usa datos de prueba en local. |
| P8 | Nombres según la propuesta del plan | «Inicio», «Mi equipo», «Mis datos», «Disponibilidad» y «Feedback»; título «Equipo · <nombre>» (E13 T10). |
| P9 | Retirar equipo invitado en el vivo queda para después | Los ensayos todavía no tienen vivo. Se anota en «Queda para después» del plan. |
| P10 | Entran todas las acciones de tareas | Cancelar, eliminar, reactivar, restaurar y confirmar por actividad en E18. **E18 crece.** |
| P11 | Desactivación definitiva de la cuenta | Estado «eliminada»; sin borrar la fila de Auth hasta decidir la retención (E17 T8). |
| P12 | Entra la hora personal de recordatorios | Solo la preferencia, 17:00 por defecto, corte de 24 h (E18 T4). |
| P13 | La agenda pública no muestra nombre ni número de serie | Contradice el acta (L1786, aprobado en L1833): **declararlo en «Reglas que cambian»**. `AGENTS.md:21` no cambia; se quita la tarea E19 T8 o se reduce. |
| P14 | Se autoriza cambiar `AGENTS.md:17` para el feedback con menciones | Al abrir E20, con entrada en `DECISIONS.md` y verificación independiente. |
| P15 | La cesión del control pide aceptación de un toque | Si no acepta, quien cedió conserva el control (E15 T9). |
| P16 | Se difiere el borrado del historial | E21 hace solo la consulta. |
| P17 | Solo caduca el aviso a 48 h | No se borra contenido hasta fijar plazos (E21 T4). |
| P18 | Los diferidos del plan no entran en E12–E21 | Cada uno se decide cuando una reunión real lo necesite dos veces. |
| P19 | La paleta queda fuera de E12–E21 | Pendiente hasta que cierres el azul en `src/app/tokens.css`. |
| P20 | «Renovar» la jornada interrumpida significa reanudarla | Como lo desarrolla el acta L2042–2048 (E15 T5). |

**Para aclarar** (lo que las respuestas no resuelven; no se eligió ninguna opción):

- [x] **P11, alcance de la desactivación (resuelta el 13/11/2026: ver arriba).** La opción recomendada decía «sin ingreso ni identidades, datos de perfil borrados, persona y historial conservados»; la respuesta registrada dice solo «estado "eliminada", sin borrar la fila de Auth». ¿Se quitan las identidades de ingreso y se borran los datos del perfil, o solo se bloquea el ingreso? Lo necesita E17 T8.
- [ ] **P2, quién puede invitar a Pastor con entrada directa.** Hoy invitan a Pastor Administración y Responsable de Programa (`DECISIONS.md`, etapa 3, «Quién invita»). ¿La entrada directa vale para las dos, o solo cuando invita Administración (como la de Administración, que solo ella crea)? Lo necesita E16 T3.
- [x] **P15, cesión sin respuesta.** Decidido el 13/11/2026: vence sola a los 2 minutos, quien cedió conserva el control, y alguien habilitado puede tomarlo igual (`DECISIONS.md`). Se construye en E15 T9.

---

## Cómo se mantiene

1. Todo lo que falta entra acá con su origen, aunque sea chico. Si no está acá, no está pendiente.
2. El orden es de prioridad. Lo primero de la sección 1 es lo próximo; no se salta a la sección 3 sin cerrar lo bloqueante.
3. Cada tarea que se empieza arranca con una prueba que falle y, si toca datos, pasa por `rls-reviewer`.
4. Al terminar algo: se tacha acá, se anota en `STATUS.md` con la verificación que sí se hizo y la que no.

## Pendientes nuevos de E20 (13/11/2026)
- [ ] **E20-a.** «Repetir con advertencia» no puede repetir una canción en el mismo repertorio (clave primaria (reunión, canción) y `save_repertoire`); hoy solo avisa. Confirmar con el propietario si debe poder repetirse. Origen: E20 T9.
- [ ] **E20-b.** «Base» del repertorio previo se interpretó como tipo de reunión (`meeting_types`); el acta no está en el repo. Confirmar. Origen: E20 T8.
- [ ] **E20-c.** Sin E2E nuevo para observación, participación, menciones ni revisión de letras (`tests/e2e-auth/feedback.spec.ts` sin ampliar). Origen: E20.
- [ ] **E20-d.** El email de feedback no se reenvía si una solicitud se reabre por reconocer a una persona retirada. Origen: E20 T4.
- [ ] **E20-e.** El campo «actividad» de la observación es texto libre, no una referencia a la actividad. Origen: E20 T1.

## Defectos del recorrido en navegador (13/11/2026)

Recorrido de E15 a E20 y P11 en el navegador integrado, **solo anotado, nada corregido**. Datos: stack Supabase local (Colima) con las 258 migraciones de `main` más las de E19, cuentas ficticias `admin`, `resp`, `integ` (organización `unidos-demo`) y una cuenta descartable creada para P11. Severidad 0 a 4 como en la revisión de UX (4 impide usar la app; 3 grave; 2 molesta pero se puede seguir; 1 cosmético; 0 observación). Sin defectos de severidad 3 ni 4. Ventana móvil 375×812 casi siempre; una pasada de escritorio (1280×800) solo del editor.

**Defectos (25: 12 de severidad 2, 13 de severidad 1)**

- [x] **R-1 (D1) · Editor con reunión inexistente · sev. 2.** Ruta `/cronograma/<id>` con un id inexistente o de otra organización, cualquier rol con acceso al editor. Esperado: «No encontramos esta reunión», como `/resumen` y `/puestos`. Observado: «No pudimos cargar esta página» (error genérico de servidor; en el log `get_meeting_review failed P0001`). Origen: el editor, anterior a E19. **Corregido (13/11/2026, rama `fix/editor-y-fixture`): pruebas nuevas (el editor con reunión inexistente responde «No encontramos esta reunión»; cada rol del fixture se guarda con `save_member_access` real sobre PGlite) vistas en rojo y luego en verde; sin migraciones**
- [x] **R-2 (R-fixture) · `scripts/fixtures/local-roles.mjs` · sev. 1.** Falla con «acceso solo-ve: Invalid level»: el nivel «viewer» se retiró en E2 y el script no se actualizó. Esperado: el fixture crea las cuentas de rol. Origen: E2. **Corregido (13/11/2026, rama `fix/editor-y-fixture`): pruebas nuevas (el editor con reunión inexistente responde «No encontramos esta reunión»; cada rol del fixture se guarda con `save_member_access` real sobre PGlite) vistas en rojo y luego en verde; sin migraciones**
- [ ] **R-3 · Editor, móvil, administración · sev. 1.** Abrir una actividad y, en su menú «…», elegir «Borrar». La actividad se borra de inmediato (sin ventana: no tenía asignados), pero el panel inferior queda abierto, vacío («Seleccioná una actividad para editar sus detalles», con «Cancelar» y «Guardar actividad»), y hay que cerrarlo con la «×». Esperado: el panel se cierra solo. Origen: E19.
- [ ] **R-4 · Editor, móvil · sev. 1.** El menú «…» de una actividad (Duplicar, Guardar como plantilla de bloque, Borrar) se dibuja desalineado: «Borrar» sale con borde propio, corrido a la izquierda y encima del campo «Nombre de la actividad». Esperado: los tres ítems con el mismo estilo y dentro del menú. Origen: E19.
- [ ] **R-5 · Editor · sev. 1.** Mismo concepto con tres palabras: botón «Agregar actividad», ventana «Agregar bloque», «Buscar tipo de bloque» y botón «Crear bloque». Esperado: un solo término (el resto de la app dice «actividad»). Origen: E19.
- [x] **R-6 · Vivo, móvil · sev. 2.** Con la jornada interrumpida, la cuenta regresiva de la actividad en curso sigue bajando (04:06 → 03:58 en 4 s) aunque el texto dice «La interrupción no cuenta como tiempo de ejecución». Al reanudar vuelve al valor real (04:06). Esperado: el reloj quieto mientras dura la interrupción. Origen: E15. **Corregido (13/11/2026, rama `fix/vivo`): pruebas nuevas (reloj quieto con `interruptedAt`, panel de interrupción, estilo del menú, `closedBy` en vivo y resumen) vistas en rojo y luego en verde; migración `20261128110000`**
- [x] **R-7 · Vivo, móvil, quien controla · sev. 2.** «Interrumpir jornada» → «Pedir la interrupción». El panel «Interrupción pendiente» queda debajo de la barra fija inferior (se corta «Cancelar la solicitud»); «Terminó» y «Se interrumpió» no muestran cuál está elegido; el selector «Actividad en curso / Dejarla interrumpida» no tiene borde ni etiqueta clara; lo mismo el selector «Cómo sigue / Elegir…» de «Reanudar la jornada». Esperado: opciones legibles, con estado elegido, y todo alcanzable sin tapar. Origen: E15. **Corregido (13/11/2026, rama `fix/vivo`): pruebas nuevas (reloj quieto con `interruptedAt`, panel de interrupción, estilo del menú, `closedBy` en vivo y resumen) vistas en rojo y luego en verde; migración `20261128110000`**
- [x] **R-8 · Vivo, móvil · sev. 1.** El menú «Más acciones» mezcla dos botones con borde («Finalizar actividad sin avanzar», «Sincronizar ahora») con filas desplegables sin borde («Interrumpir jornada», «Cerrar reunión»), y se abre encima del contenido. Esperado: estilo uniforme. Origen: E15. **Corregido (13/11/2026, rama `fix/vivo`): pruebas nuevas (reloj quieto con `interruptedAt`, panel de interrupción, estilo del menú, `closedBy` en vivo y resumen) vistas en rojo y luego en verde; migración `20261128110000`**
- [x] **R-9 · Vivo cerrado y Resumen · sev. 2.** Cerrar una reunión con una actividad en curso desde «Cerrar reunión definitivamente». El vivo cerrado muestra «Cierre real 16:59», «1 de 2 ejecutadas» y el plan contra lo real, pero no dice **quién cerró**; el Resumen tampoco. Esperado (E15): «Cerró <nombre>» a la vista. No se buscó en el historial de la reunión; si está ahí, falta llevarlo a estas pantallas. Origen: E15. **Corregido (13/11/2026, rama `fix/vivo`): pruebas nuevas (reloj quieto con `interruptedAt`, panel de interrupción, estilo del menú, `closedBy` en vivo y resumen) vistas en rojo y luego en verde; migración `20261128110000`**
- [x] **R-10 · Resumen y Puestos de una reunión finalizada · sev. 1.** «Ensayo de Música» (Finalizada) sigue mostrando «Necesitan atención: Falta elegir responsable · Intercesión» y el botón «Editar». Esperado: nada que atender en una reunión terminada. Origen: E17. **Corregido (13/11/2026, rama `fix/reunion-finalizada`): pruebas de Resumen y Puestos (finalizada: sin «Falta elegir responsable» ni «Editar»; abierta: igual que antes) vistas en rojo y luego en verde**
- [x] **R-11 · «Equipo del área», administración · sev. 2.** «Nombrar Responsable» a una persona: aparece «Listo. Si nombraste a alguien, la persona tiene que aceptar…», pero al recargar la pantalla no muestra la propuesta pendiente ni a quién (solo queda en la base: `team_responsible_proposals`, `pending`). Esperado: «Propuesta pendiente: <nombre>» con opción de retirarla. Origen: E17. **Corregido (13/11/2026, rama `fix/equipo-area`): pruebas nuevas (página «Equipo del área»: propuesta pendiente con retiro, confirmación con efectos, Administración y equipo vacío; mensaje de Inicio al responder; selector de área sin reuniones) vistas en rojo y luego en verde; sin migraciones**
- [x] **R-12 · Inicio, Responsable propuesto · sev. 2.** La tarjeta «Te propusieron como Responsable» promete «recibirás un resumen para revisarlas» (las facultades). Tras «Aceptar» solo cambia la dirección (`?responsable=aceptada`) y el rol; no hay confirmación ni resumen. Esperado: mensaje de listo y el resumen de facultades. Origen: E17. **Corregido (13/11/2026, rama `fix/equipo-area`): pruebas nuevas (página «Equipo del área»: propuesta pendiente con retiro, confirmación con efectos, Administración y equipo vacío; mensaje de Inicio al responder; selector de área sin reuniones) vistas en rojo y luego en verde; sin migraciones**
- [x] **R-13 · «Equipo del área», Responsable · sev. 2.** «Quitar del área» retira al Integrante al instante: sin confirmación ni efectos a la vista (asignaciones, tareas). Esperado (E17): ventana con consecuencias antes de confirmar. Origen: E17. **Corregido (13/11/2026, rama `fix/equipo-area`): pruebas nuevas (página «Equipo del área»: propuesta pendiente con retiro, confirmación con efectos, Administración y equipo vacío; mensaje de Inicio al responder; selector de área sin reuniones) vistas en rojo y luego en verde; sin migraciones**
- [x] **R-14 · «Equipo del área» · sev. 1.** (a) Al Responsable le dice «eso lo hace Admin»; en el resto de la app es «Administración». (b) «Personas del área» queda como título vacío cuando el equipo no tiene miembros (sin «Todavía no hay personas»). Origen: E17. **Corregido (13/11/2026, rama `fix/equipo-area`): pruebas nuevas (página «Equipo del área»: propuesta pendiente con retiro, confirmación con efectos, Administración y equipo vacío; mensaje de Inicio al responder; selector de área sin reuniones) vistas en rojo y luego en verde; sin migraciones**
- [x] **R-15 · Inicio, Integrante · sev. 2.** Con una tarea necesaria y vencida asignada (visible en «Mi equipo» como «Tu próximo paso: Armar proyección»), Inicio dice «Mirá el cronograma», «No tenés nada para responder» y «Nada pendiente». Esperado: la tarea asignada se ve en Inicio. Origen: E18. **Corregido (13/11/2026, rama `fix/tareas`): pruebas nuevas (RPC my_open_tasks sobre PGlite, Inicio con tarea vencida y con lectura fallida, aviso de fecha pasada en el formulario, etiqueta «Vencida» con tono de alerta) vistas en rojo y luego en verde; migración `20261128120000`**
- [x] **R-16 · Mi equipo · sev. 1.** Una tarea con fecha límite pasada se crea sin aviso y nace «Vencida»; la etiqueta «Vencida» usa el mismo estilo que «Necesaria» (no destaca). Origen: E18. **Corregido (13/11/2026, rama `fix/tareas`): pruebas nuevas (RPC my_open_tasks sobre PGlite, Inicio con tarea vencida y con lectura fallida, aviso de fecha pasada en el formulario, etiqueta «Vencida» con tono de alerta) vistas en rojo y luego en verde; migración `20261128120000`**
- [ ] **R-17 · Nueva reunión · sev. 1.** Sin plantillas, el enlace «Crear una plantilla» lleva a Catálogos, que dice que una plantilla se crea desde una reunión ya guardada. Esperado: texto que explique el camino o atajo. Origen: E19.
- [ ] **R-18 · Catálogos → Series · sev. 2.** El nombre de la serie es un campo editable sin borde ni fondo: parece texto, y debajo solo hay «Renombrar 3 reuniones» y «Archivar». Renombrar funciona («Cambio guardado»), pero no se descubre. Origen: E19.
- [x] **R-19 · Observación sobre una reunión cerrada · sev. 2.** `/cronograma/<id>/observacion` de una reunión Finalizada se ofrece normal; recién al enviar vuelve con «La reunión ya está cerrada o cancelada» y el texto escrito se pierde. Esperado: avisar antes, o conservar el texto. Origen: E20. **Corregido (13/11/2026, rama `fix/feedback`): pruebas nuevas (observación sobre reunión cerrada avisa sin mostrar el formulario; RPC feedback_request_mention_options sobre PGlite; la pantalla de Feedback ofrece por solicitud solo los equipos que trabajaron) vistas en rojo y luego en verde; migración `20261128130000`**
- [x] **R-20 · Feedback · sev. 1.** «Mencionar con @» ofrece los cinco equipos como «(quienes trabajaron en la reunión)» aunque la reunión solo tenía actividades de uno o dos. Origen: E20. **Corregido (13/11/2026, rama `fix/feedback`): pruebas nuevas (observación sobre reunión cerrada avisa sin mostrar el formulario; RPC feedback_request_mention_options sobre PGlite; la pantalla de Feedback ofrece por solicitud solo los equipos que trabajaron) vistas en rojo y luego en verde; migración `20261128130000`**
- [x] **R-21 · «Eliminar cuenta» (P11) · sev. 2.** Tras eliminar la cuenta descartable se vuelve a Personas (`?ok=eliminada`) sin ningún mensaje de confirmación. La baja sí se aplicó (ingreso bloqueado, perfil vacío «Cuenta eliminada»). Origen: P11. **Corregido (13/11/2026, rama `fix/eliminar-cuenta`): pruebas nuevas (Personas con `?ok=eliminada` muestra la confirmación; la ficha dice «1 forma» / «N formas») vistas en rojo y luego en verde; sin migraciones**
- [x] **R-22 · «Eliminar cuenta» (P11) · sev. 1.** «Se bloquea el ingreso y se quitan 1 formas de ingreso»: concordancia (debería ser «1 forma de ingreso»). Origen: P11. **Corregido (13/11/2026, rama `fix/eliminar-cuenta`): pruebas nuevas (Personas con `?ok=eliminada` muestra la confirmación; la ficha dice «1 forma» / «N formas») vistas en rojo y luego en verde; sin migraciones**
- [ ] **R-23 · Personas con aviso · sev. 1.** Después de cargar `/administracion/personas?ok=eliminada` queda en el árbol un nodo de estado «Cargando contenido»; mismo patrón que el «Cargando la agenda» ya anotado en §2 (E14 T6). Origen: E13/E14. *(13/11/2026, sesión de corrección: no se tocó. El esqueleto vive en `PageSkeleton` bajo `loading.tsx` y lo desmonta React al resolver; que quede un nodo tras la redirección solo se ve con el árbol de accesibilidad real. Necesita navegador o lector de pantalla; se pregunta al propietario si lo toma E14 T6.)*
- [ ] **R-24 · Editor, escritorio · sev. 1.** En la barra «Agregar bloque / Tiempo libre / Encabezado» sobra una palabra suelta, «Bloque», fuera de los botones. Origen: E19.
- [x] **R-25 · Mi equipo, Responsable de dos equipos · sev. 2.** Con `resp` (Responsable de Media y de Alabanza) y sin reuniones próximas, «Mi equipo» muestra solo Media y no hay selector de área (el de Administración sí lo tiene); Alabanza se alcanza solo por «Equipo del área» o por la dirección. Esperado: poder cambiar de área. Origen: E17. **Corregido (13/11/2026, rama `fix/equipo-area`): pruebas nuevas (página «Equipo del área»: propuesta pendiente con retiro, confirmación con efectos, Administración y equipo vacío; mensaje de Inicio al responder; selector de área sin reuniones) vistas en rojo y luego en verde; sin migraciones**

### Cubierto sin defectos

- Mobile: Inicio, Cronograma, Disponibilidad y `/disponibilidad/equipo` (se ven, no se envió ninguna consulta), Confirmaciones, Avisos, Notas (vacías), Calendario (con «Reunión de equipo · …»), Administración (Accesos, Personas, Reportes, Diagnóstico) y Catálogos: se ven y el texto está en español.
- Editor: «Agregar aquí» entre actividades (inserta en el lugar), confirmación de publicar, «Nombre de la serie» y «Repetir cada semana» (crearon 3 borradores y el editor dice «Serie: … · N.º 1»), renombrar la serie.
- Vivo: iniciar, interrumpir (con pregunta), reanudar eligiendo «Continuar», cerrar con actividad en curso (con casilla de confirmación); el plan contra lo real queda bien.
- E17: proponer Responsable, aceptar desde Inicio, sumar Integrante, activar y desactivar «Puede asignar» con historial de facultades; «Falta elegir responsable» en Puestos y Resumen.
- E18: crear tarea con fecha límite, «No puedo hacerla» con motivo (queda «la tarea necesita responsable»).
- E20: «Enviar una observación» (ok), responder feedback con categoría, comentario y mención (queda «Respuesta enviada. No podés ver ni editar lo que escribiste»).
- P11: la ficha muestra efectos y casilla de confirmación; eliminar bloquea el ingreso y vacía el perfil.

### No se pudo recorrer y por qué

- **E16 (invitaciones):** aceptar o rechazar por equipo desde Inicio, cancelar por equipo e historial: no había invitaciones; armarlas por Personas llevaba más tiempo del disponible.
- **E15:** cesión del control con aceptación, suplente, aviso y «Aplicar cambios», panel «Enviar cambios al vivo»: pedían una segunda cuenta operando a la vez; «Cerrar jornada» como botón propio no apareció (en el menú figura «Cerrar reunión»; al interrumpir aparece «Cerrar jornada»; no se probó).
- **E17:** suspensión de cuenta, selector de Responsable de participación con personas que dijeron «puedo» (solo se vio «Sin elegir»).
- **E18:** recordatorios, función principal, reemplazo durante la reunión, aviso de reuniones idénticas, recuperar disponibilidad, retirar equipo invitado, confirmar actividades por separado (sin asignaciones reales en reuniones publicadas).
- **E19:** deslizar para borrar, ventana de consecuencias de «Borrar» (las actividades no tenían asignados, por eso no apareció), partes como plantilla, tareas con plazo relativo, base habitual, filtro «Reuniones de equipo» del Calendario.
- **E20:** participación parcial y su corrección, repertorio previo, lectura de canciones para Sonido y Sonido Stream, «Letra actualizada» y «Letra copiada» (no había canciones ni repertorio).
- **Transversal:** teclado (no se recorrió sistemáticamente) y escritorio (solo el editor). Quedaron sin enviar: Disponibilidad, Notas y Confirmaciones.
- **Datos locales que quedaron** (no se tocó `db reset`): «Ensayo de Música» ahora Finalizada con el vivo cerrado y una solicitud de feedback respondida; serie «Domingos demo 2» (3 reuniones, la del 29/11 publicada); una tarea y su asignación al Integrante; `resp` es Responsable de Alabanza; cuenta descartable eliminada.
