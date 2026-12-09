# Crono US: contexto y alcance de la revisión

- **Actualización:** 23/10/2026, America/Argentina/Buenos_Aires.
- **Versión:** inicial aplicada a Crono US.
- **Qué se revisó:** metodología adjunta; documentación del repositorio; checkout local y puntos de entrada de código.
- **Qué se agregó, cambió o corrigió:** Ficha de Crono US, contraste inicial de estados, fortalezas, tareas, focos de investigación y límites de evidencia.
- **Qué sigue pendiente o no se revalidó:** No hay investigación externa, entrevistas, auditoría visual actual, ejecución de tests de app ni comprobación remota nueva.
- **Estado:** BORRADOR PARA REVISAR CON EL PROPIETARIO. No aprueba implementación.
- **Fuente editable:** [01-contexto-y-alcance-crono-us-2026-10-23.md](01-contexto-y-alcance-crono-us-2026-10-23.md).
- **PDF:** 01-contexto-y-alcance-crono-us-2026-10-23.pdf (PDF generado fuera del repositorio; no se versiona).

## 1. Resultado en una página

**Crono US no necesita empezar de cero.** El repositorio y sus documentos describen una PWA que cubre planificación, personas/equipos, asignaciones, publicación, operación y feedback. La revisión debe determinar qué conservar, qué fricción continúa vigente y qué parte de la evolución v2 vale la pena validar antes de construirla.

Tres hechos orientan esta primera etapa:

1. Hay una base funcional y evidencia histórica de pruebas/entrega; no equivale a una nueva certificación del estado remoto.
2. El checkout observado incluye invitados temporales y tiempo libre; no se ha demostrado aquí que esas pantallas estén desplegadas.
3. El Roadmap v2 propone vistas por tarea, dependencias y cues; su dirección está aprobada, no su implementación ni cada contrato técnico.

**Estado de esta etapa:** contexto inicial elaborado y contrastado en puntos de código; pendiente de revisión humana. No constituye la auditoría integral ni una lista de bugs confirmados.

## 2. Ficha del producto

- **Nombre visible:** Crono US; identificador técnico `cronounidos`.
- **Propietario:** Damián. Equipo piloto y validadores específicos: por designar.
- **Repositorio:** https://github.com/damianjure/cronounidos (URL registrada en package.json, no nueva comprobación de visibilidad o refs remotas).
- **Ruta:** /Users/damian/Documents/ChatGPT/Crono Unidos.
- **Versión analizada:** rama `codex/one-time-guests`, HEAD `d681d26c735ad5daeea41f16f4c6b3ac84648026`, mensaje «feat(editor): edit a guest's role as free text».
- **Árbol de trabajo previo:** cambios en docs/ROADMAP.md y docs/STATUS.md; sin seguimiento .atl/, .clauderules, NOTAS-PROYECTO.md, docs/producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md y docs/ROADMAP-V2.md. Se preservan; no forman todos parte del HEAD.
- **Estado de producto:** Production documentada en STATUS/PRODUCTION-RELEASE; código posterior en rama local. No se equipara HEAD con main ni con unidos.digital.
- **Plataforma/stack:** Next.js App Router, TS strict, Tailwind, componentes UI, dnd-kit, Supabase y Vercel. Versiones declaradas en package.json: Next 16.4.2, React 19.3.1 y TS 6.0.3; no revisión nueva de seguridad ni de instalación efectiva.
- **Público/mercado:** coordinación de Unidos para Servir, Argentina; español rioplatense. Expansión a otras iglesias y comercialización no confirmadas.
- **Modelo de negocio:** no se aportaron precios, ingresos, costos operativos consolidados ni intención comercial. No inferir modelo freemium, PMF o mercado alcanzable.
- **Formato de revisión:** Markdown y PDF locales; trabajo por etapas, sin cambios de aplicación.

## 3. Problema y propuesta de valor

**Hecho de alcance (SRC-002):** sustituir el cronograma estático por el circuito crear → editar → asignar → confirmar → publicar → operar en vivo → recibir feedback.

**Valor que se desprende del diseño existente:** mantener un plan único con horarios coherentes y acceso adecuado a cada tarea. Personas y equipos pueden intervenir sin confundirse con cuentas o permisos. El plan publicado no debe mutar porque alguien edite un borrador.

**Hipótesis de mejora (no hallazgo de usuarios):** a un voluntario puede resultarle más fácil reconocer qué debe hacer si la misma reunión destaca sus tareas y las necesidades de su equipo. La hipótesis coincide con la dirección del Roadmap v2, pero falta comprobar su comprensión y utilidad con personas reales.

## 4. Usuarios, roles y tareas

- **Administración:** aprueba cuentas y permisos; gestiona identidad/directorio según contrato; consulta feedback identificado y reportes. No usar su acceso amplio para simular al integrante.
- **Planificación:** crea/duplica reuniones, configura bloques y recursos, asigna y publica dentro de su alcance.
- **Editor:** contrato histórico específico para cronogramas/contenidos; no confundir con administración de contactos, cuentas o permisos. Los grants efectivos deben contrastarse en la etapa 16.
- **Responsable:** gestiona asignaciones y confirmaciones del equipo autorizado. Ser responsable operativo no concede operación global.
- **Integrante:** consulta lo permitido, responde a sus asignaciones, informa disponibilidad y responde feedback solicitado.
- **Público sin login:** consulta actividades, horario y duración de reuniones publicadas; no personas, notas, recursos o borradores.
- **Invitado temporal de una actividad:** dato local de nombre/función sin persona de directorio ni cuenta por defecto. No es el visitante anónimo de la agenda pública.

Una persona puede cumplir varios trabajos. Las futuras proto-personas no se usarán como roles exclusivos ni como reglas de autorización.

Tareas principales para los futuros flujos: ingresar/aprobar; crear/duplicar; editar/guardar; asignar/resolver conflictos; confirmar/rechazar/reemplazar; publicar/consultar; operar/cerrar; solicitar/responder/revisar feedback; administrar catálogos y recursos cuando exista permiso.

## 5. Qué hay y con qué evidencia

Este es un inventario de **áreas**, no el inventario exhaustivo de funciones F-XXX de la etapa 8. No se asigna aquí una cantidad artificial de tarjetas.

| Área | Evidencia inicial | Estado y límite |
|---|---|---|
| Acceso aprobado | src/lib/auth.ts; layout interno | Código leído: identidad, membresía y perfil; guard general. No prueba toda autorización/RLS. |
| Navegación responsive | src/components/shell.tsx; src/app/mas/page.tsx | Código leído: desktop con más destinos; móvil Inicio/Cronograma/Calendario/Más. No prueba comprensión o usabilidad. |
| Inicio propio | src/app/(interno)/inicio/page.tsx | Código leído: reuniones y RPC de asignaciones propias. No prueba datos actuales. |
| Consulta versus edición | ruta cronograma/[id]/ver; agenda/server | Código leído: consulta publicada o borrador inicial según contexto y enlace de edición. Faltan pruebas actuales de toda la selección y privacidad. |
| Agenda pública | src/app/reuniones/[id]/page.tsx | Código leído: publicClient y public_agenda. El payload SQL completo se auditará después; el nombre RPC no prueba seguridad. |
| Editor, DnD, cola y rollback | cierres S2, MOBILE-UX, DECISIONS; componentes presentes | Implementación y pruebas documentadas históricamente. No se ejecutó nuevo DnD, guardado o rollback. |
| Directorio y funciones | CIERRE-UX; directorio y tests presentes | Alta unificada/invitación recuperable documentadas como implementadas. No se enviaron invitaciones ni se repitió QA. |
| Cobertura | src/lib/staffing/coverage.ts | Código leído: excluye opcionales; sin requeridos gris; gate crítico impide verde. Sin test ejecutado hoy. |
| Confirmaciones y reemplazos | decisiones, Sprint 3, tests presentes | Implementación histórica; requiere nueva regresión para certificar checkout. |
| Avisos, disponibilidad e intercambios | STATUS Olas 2–3; rutas/tests presentes | Documentados; presencia de rutas no certifica cada acción o envío. |
| Canciones, recursos e impresión | cierres y rutas/componentes presentes | Bibliotecas y salidas documentadas; permisos/descarga actuales pendientes de auditoría. |
| Vivo y puntualidad | MODO-EN-VIVO-V2; live-console y tests presentes | Release histórico documentado; no medición nueva ni garantía de recepción/latencia. |
| Feedback y correo | PRD, decisiones, EMAIL y tests presentes | Privacidad/+10 min/outbox documentados; scheduler y entrega actuales no comprobados. |
| PWA y temas | navegación/decisiones; public/sw.js y tests presentes | Contratos y resultados históricos. Instalación física y limpieza entre cuentas requieren verificación específica. |
| Invitados temporales | responsible-picker leído; STATUS; tests de integración presentes | Código local observado; migración compartida documentada. UI remota y E2E autenticada no revalidadas. |
| Tiempo libre | STATUS; migración/test integration/free-time presentes | Implementación local y esquema compartido documentados; despliegue de UI no revalidado. |

**No ejecutado en esta entrega:** lint/typecheck/tests/build de aplicación, suite RLS, E2E, verificación de Storage, instalación PWA o recorrido autenticado. Las cifras 581/76, 561/74 u otras son checkpoints de documentos, no resultados de hoy.

## 6. Fortalezas y regresiones a proteger

- Publicado y borrador separados; revisión congelada al iniciar.
- Entidades normalizadas; persona ≠ cuenta ≠ función ≠ permiso.
- Autorización servidor/RLS; clientes públicos separados de sesión autenticada.
- Fórmula de cobertura por puestos requeridos confirmados, con críticos y estado gris sin requerimientos.
- Historial de rechazo/reemplazo y confirmaciones reiniciadas al duplicar.
- Cronología lineal, paralelas por offset, drag por handle y alternativa accesible.
- Control de concurrencia, idempotencia y rollback; un error incierto no es éxito ni prueba de rollback.
- Instantes reales del servidor, ETA, reconciliación y cierre explícito; sin transiciones encoladas offline.
- Feedback privado administrativo, solicitudes idempotentes tras +10 min del cierre efectivo.
- Mobile-first, temas y scope PWA `/crono`; no cachear datos privados para disimular latencia.

Estos son contratos a conservar, no certificaciones nuevas. Cada propuesta futura debe enumerar cuáles afecta y su regresión necesaria.

## 7. Evolución aprobada versus producto actual

**Dirección registrada en Roadmap v2:** datos de reunión simples; dependencias explícitas de equipos; prioridad Mío/Mi equipo/Necesita a mi equipo; vistas Técnica/Música/Pastor/Ujieres sobre el mismo plan; cues Preparar/Listo/Ejecutar/Recibido; medición y piloto.

**Todavía pendiente:** contratos y baseline V2-0; implementación V2-1…V2-5; aceptación V2-6. No confundir el texto «Prepararse» de la consola actual con el modelo futuro de cues con acuses. Tampoco confundir asignaciones propias en Inicio con el sistema completo de prioridad contextual.

**Diferido:** teleprompter, recortes/ajustes automáticos, setlist operativo, capacitación, chat, transpositor/PDF anotable/pistas, ProPresenter, WhatsApp, marca blanca y nueva infraestructura sin evidencia.

Google es una ampliación histórica autorizada: el código y el éxito Preview de una cuenta están documentados; no hay aprobación nueva para cambiarlo ni prueba de su estado actual en Production.

## 8. Primeros hallazgos documentales

### HAL-001 — El PRD conserva un estado anterior al lanzamiento

- **Evidencia:** primera línea de estado de PRD dice Production pendiente; STATUS y PRODUCTION-RELEASE registran la release 22/10 (`243087c`, deployment `dpl_BfZP6uPsaKUaNkmS9BiG5pnfMZ6N`).
- **Clasificación:** diferencia documental local comprobada; no fallo de aplicación ni nueva inspección de Vercel.
- **Consecuencia:** usar el PRD para alcance y STATUS/cierres posteriores para cronología, indicando evidencia histórica.
- **Candidato:** reconciliar estados al terminar la revisión; decisión pendiente, no edición automática del PRD.

### HAL-002 — Un mismo documento conserva varios checkpoints

- **Evidencia:** STATUS registra lanzamiento y, más abajo, checkpoints previos «Production sin cambios»; MODO-EN-VIVO-V2 declara release y conserva una explicación de convivencia anterior.
- **Clasificación:** riesgo de lectura sin contexto temporal, no contradicción funcional demostrada.
- **Consecuencia:** cada afirmación del estudio llevará fecha, versión y entorno; no tratar una frase histórica como vigente por estar en el archivo.
- **Candidato:** reforzar señalización histórica; pendiente.

### HAL-003 — Tres dimensiones de entrega deben permanecer separadas

- **Evidencia:** STATUS registra código local para invitados/tiempo libre, migraciones compartidas reconciliadas y UI remota pendiente.
- **Clasificación:** límite explícito de verificación; no afirmar que esté roto ni que esté desplegado.
- **Consecuencia:** inventario futuro con columnas código, prueba ejecutada y entorno desplegado, no un único «listo».

### HAL-004 — La evolución v2 necesita validación, no otro scaffolding

- **Evidencia:** Roadmap v2 mantiene el plan único y declara contratos pendientes; el checkout ya tiene guard, editor, consulta y consola.
- **Clasificación:** dirección existente + hipótesis de valor; no un hallazgo de usuarios.
- **Consecuencia:** investigar encontrabilidad y coordinación antes de proponer reconstrucciones o nuevas infraestructuras.

No se asigna severidad P1/P2 a estos ítems: aún no hay fallos de tarea reproducidos con impacto y alcance medidos.

## 9. Preguntas materiales y supuestos de trabajo

No bloquean la adaptación ni esta etapa documental. Antes de ejecutar la investigación externa o el piloto sí deben resolverse:

1. **Uso interno o comercialización:** supuesto inicial, mejorar el uso interno de Unidos para Servir. Si se busca vender, cambia el análisis de mercado y segmentación.
2. **Quién valida y en qué condiciones:** seleccionar planificación, responsable/operador y voluntarios, incluyendo personas con varias funciones, sin usar datos del directorio sin permiso. Faltan dispositivos/red y tareas piloto.
3. **Competidores relevantes:** no hay tres homologados. Preparar candidatos y verificar identidad/encaje antes de extraer reseñas o mapear menús.
4. **Extracción:** tope monetario y de registros, idiomas, período, tiendas, acceso y conservación. Por defecto no ejecutar scraping ni Actors pagos.
5. **Versión para el futuro recorrido:** elegir checkout, Preview o Production y capturar evidencia de origen. Por defecto esta entrega se limita al checkout y documentos locales.
6. **Criterio de éxito:** no hay baseline de tiempo para encontrar tarea, respuesta a asignaciones ni propagación live. Proponer y acordar mediciones; no inventar porcentajes de mejora.

No se aportaron analíticas/entrevistas/datasets actuales; eso significa «no disponibles para esta entrega», no «no existen».

## 10. Registro de fuentes y nivel de evidencia

Todos los archivos locales se observaron el 23/10/2026; las fechas de eventos históricos siguen siendo las del documento. Rutas relativas a la raíz del repositorio.

| ID | Fuente | Qué respalda | Límite |
|---|---|---|---|
| SRC-001 | AGENTS.md | Reglas, seguridad y gates | Instrucción, no evidencia ejecutada. |
| SRC-002 | docs/PRD.md | Objetivo, roles, contratos y exclusiones iniciales | Estado de portada histórico; posteriores ampliaciones en decisiones. |
| SRC-003 | docs/STATUS.md | Cronología local y pendientes registrados | No revalidación remota. |
| SRC-004 | docs/DECISIONS.md | Autorizaciones y reglas revisadas | Leer correcciones posteriores, no aislar entradas antiguas. |
| SRC-005 | docs/ROADMAP.md; docs/ROADMAP-V2.md | Histórico y evolución propuesta | Dirección aprobada no es implementación. |
| SRC-006 | docs/archivo/CIERRE-UX-2026-10-21.md; docs/MOBILE-UX.md | Entregas y contratos de interacción | Resultados históricos. |
| SRC-007 | docs/MODO-EN-VIVO-V2.md; docs/archivo/PRODUCTION-RELEASE.md | Alcance live y release documentada | Conviven checkpoints; no QA remota nueva. |
| SRC-008 | docs/EMAIL.md; docs/GOOGLE-AUTH.md | Correo/OAuth y restricciones por entorno | No se consultaron cuentas o configuración actual. |
| SRC-009 | src/lib/auth.ts; src/components/shell.tsx; src/app/mas/page.tsx | Guard y entradas de navegación leídos | No auditoría completa de seguridad/IA. |
| SRC-010 | src/app/(interno)/inicio/page.tsx; cronograma/[id]/ver/page.tsx; src/lib/agenda/server.ts | Asignaciones propias y consulta | Lectura parcial del recorrido/DTO. |
| SRC-011 | src/app/reuniones/[id]/page.tsx; src/lib/staffing/coverage.ts | Cliente público y gate de cobertura | No prueba de payload SQL ni ejecución nueva. |
| SRC-012 | src/components/editor/responsible-picker.tsx | Invitados y alta rápida local | No verifica persistencia/E2E. |
| SRC-013 | package.json; vitest.config.ts; tests/ | Stack/scripts y pruebas disponibles | Existencia de test no significa prueba aprobada hoy. |
| SRC-014 | NOTAS-PROYECTO.md; docs/producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md | Ideas y origen del Roadmap v2 | Propuestas, no funciones actuales. |
| SRC-015 | guía adjunta, hash en manifiesto | Método de 18 etapas | No evidencia sobre usuarios de Crono. |

El manifiesto fuentes-checkout-2026-10-23.json inventaría el corpus de docs y sus hashes previos al trabajo. Se relevaron sus archivos y se revisaron fuentes rectoras más secciones/extractos del historial. **No se afirma lectura crítica exhaustiva línea por línea de todos los anexos ni inspección nueva de cada imagen/HTML.** En etapas posteriores se profundiza cada fuente usada para una conclusión.

## 11. Verificaciones y límites del entorno

- Git del sistema y python3 del sistema inicialmente fallaron por ausencia de Xcode Command Line Tools; no se instalaron herramientas ni se cambió configuración del equipo.
- Se usaron Git/Python/Node del runtime documentado de Codex. El marcador PDF requirió OPENSSL_CONF=/dev/null solo para su proceso; no se leyó ni alteró configuración SSL del sistema.
- Git local permitió identificar rama/HEAD y cambios previos. No hubo fetch, push, merge, commit ni consulta a cuentas.
- Solo se generan documentos, PDFs y evidencia local de sus comprobaciones. No se alteran .env, secretos, Supabase, personas, reuniones o despliegues.
- La comprobación del paquete documental se registra en verificacion-documental-2026-10-23.json. No equivale a lint/tests/build de la aplicación.

## 12. Siguiente paso

Revisar este contexto. Después preparar procedimientos y alcance de fuentes (etapa 2) y la lista verificable de candidatos/muestra (etapa 3). Sin autorización de extracción se puede investigar documentación pública, dejando explícito que no es una muestra de reseñas extraída.

Las propuestas HAL-001…HAL-004 siguen pendientes. El siguiente objetivo es reunir evidencia que permita decidir, no implementar automáticamente el Roadmap v2.
