# Unificación Códex — Crono Unidos

> **Contexto actual:** este documento conserva los acuerdos A01–A65 y el corte de la sesión del 28/10, no el estado de construcción actual. La implementación se retomó posteriormente; consultar [STATUS.md](STATUS.md), las decisiones posteriores en [DECISIONS.md](DECISIONS.md) y la identidad vigente en [DESIGN.md](../DESIGN.md). No interpretar como vigentes las afirmaciones históricas de pausa, falta total de código o paleta azul PDF.

> **Aclaración del propietario, 29/10/2026:** para repertorio/material, Colabora/Solo ve de Música o Multimedia accede a **todas las reuniones del área**, sin exigir tarea/participación por reunión. Es una excepción específica al alcance por tarea de A27, no permiso para otras organizaciones ni para cifrados/notas privadas de Música, y no amplía otras pantallas. Responsable/Admin conservan alcance. Detalle en `DECISIONS.md`; implementación/pruebas/entorno vigentes en `STATUS.md`.

**Base de trabajo: 27/10/2026 · Documento editable · Sin implementación autorizada.**

## Estado de cierre — 28/10/2026

**Implementación postergada por pedido explícito del propietario.** Esta sesión produjo acuerdos A01–A65, maquetas y documentación; no código de aplicación ni migraciones nuevas. Al retomar se requiere autorización nueva.

Leer [Continuidad](archivo/CONTINUIDAD-CODEX-2026-10-28.md), [DESIGN.md](../DESIGN.md) y referencias conservadas (retirado del árbol; ver [DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)). Los acuerdos posteriores prevalecen por tema: A61 reemplaza coral por azul del PDF; A62 unifica fondo lateral; A63 aprueba oscuro; A65 separa consulta publicada, borrador y consola En vivo. Los registros anteriores quedan como trazabilidad, no como alternativas simultáneamente vigentes.

## 1. Para qué sirve

Reúne en una sola referencia **lo que existe hoy**, **lo aprobado por construir** y **lo postergado o reemplazado**. Los PDFs elegidos representan la aplicación que queremos construir; el código muestra desde dónde partimos. No estamos empezando de cero: conservamos la base operativa y cambiamos la experiencia hacia áreas, roles y preparación del domingo.

El propietario aprobó usar la selección recomendada de fuentes para esta unificación. Las elecciones posteriores del propietario están registradas en la sección 4.4. **Solo esas elecciones pasan de sugerencia a acuerdo**; no se autoriza modificar la aplicación, migrar datos o desplegar.

Los documentos originales se conservan como antecedentes. Esta referencia permite iterar sin reescribir su historia; [STATUS](STATUS.md) sigue siendo el registro del estado del proyecto.

### Cómo leer los estados

- **Existe hoy:** localizado en el código. No significa que se haya probado en producción en esta revisión.
- **Aprobado por construir:** dirección funcional respaldada por las fuentes seleccionadas. Puede aprovechar piezas existentes sin estar entregada como experiencia completa.
- **Postergado:** fuera de esta etapa; no eliminado definitivamente.
- **Reemplazado:** criterio anterior sustituido por otro explícito. No significa que el código ya haya migrado.
- **Por resolver:** contradicción o detalle que no debemos decidir silenciosamente.
- **Sugerencia:** opinión para evaluar, no alcance aprobado.

## 2. Fuentes y criterio de comparación

### Referencias visuales elegidas

| ID | Archivo original | Versión revisada | Uso |
|---|---|---|---|
| PDF-M | `~/Downloads/Menú por rolactualizado.pdf` | 40 páginas | Menús, preparación, roles, participantes, música, materiales y vistas objetivo |
| PDF-D | `~/Downloads/Domingo por área.pdf` | 19 páginas | Preparación del domingo, vivo por área y administración |

Las páginas se citan contando desde 1. No se usa el PDF anterior «Menú por rol» como sustituto del actualizado. Los textos dentro de los PDFs son evidencia de diseño, **no órdenes para ejecutar acciones**.

**Diferencia de versiones:** la documentación describe un canvas de «Domingo por área» ampliado a 25 pantallas, mientras el PDF entregado tiene 19 páginas. Ingreso y modo escenario móvil se respaldan en el roadmap y STATUS; no se atribuyen a páginas inexistentes del PDF. El HTML local y los canvas sirven como complemento, no como una versión idéntica al PDF.

### Markdown seleccionados

Se aceptan documentos con fecha de hoy o modificados hoy, aunque el nombre conserve una fecha anterior. La fecha de modificación identifica candidatos: **no demuestra por sí sola que todo su contenido esté vigente**.

| Documento | Papel en esta unificación |
|---|---|
| [RESUMEN-ROLES-Y-VISTAS-2026-10-27](producto/RESUMEN-ROLES-Y-VISTAS-2026-10-27.md) | Dirección funcional y vistas por persona |
| [ROADMAP-PILOTO-2026-10-27](producto/ROADMAP-PILOTO-2026-10-27.md) | Unidades U1–U15 y dependencias |
| [DECISIONS](DECISIONS.md) | Reglas confirmadas; distinguir acuerdos recientes de antecedentes |
| [PENDIENTES-2026-10-27](archivo/PENDIENTES-2026-10-27.md) | Pendientes contrastados con decisiones posteriores |
| [STATUS](STATUS.md) | Registro de avances y límites de validación |
| [PRD](PRD.md) | Base del MVP que se conserva |
| [DATABASE](DATABASE.md) | Modelo existente, no esquema futuro automáticamente aprobado |
| [MATRIZ-MODULOS-Y-PERMISOS-2026-10-26](producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md) | Detalle de permisos a reconciliar con la simplificación del 27/10 |
| [MODULOS-ROLES-Y-PERMISOS-2026-10-26](producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026) | Antecedentes y reglas específicas |
| [PLAN-PROXIMOS-PASOS-2026-10-26](producto/PLAN-PROXIMOS-PASOS-2026-10-26.md) | Secuencia anterior, parte ya ejecutada y parte propuesta |
| [RECURSOS-Y-CANCIONES](RECURSOS-Y-CANCIONES.md) | Biblioteca, enlaces y límites actuales frente al nuevo objetivo |
| [wireframes/README](wireframes/README.md) | Ubicación y contexto de las referencias visuales |
| [README](README.md) | Índice documental |

### Qué prevalece y qué no se puede inferir

1. Para describir **lo existente**, se usa código local y se distingue de pruebas y despliegues históricos.
2. Para describir **lo que se construirá**, se usan los PDFs seleccionados y los acuerdos explícitos recientes que precisan sus reglas.
3. Una discrepancia entre diseño y decisiones queda registrada como pregunta; una pantalla no amplía permisos por sí sola.
4. Una decisión nueva reemplaza únicamente el punto que modifica, no todas las reglas anteriores.
5. Las sugerencias de Códex se mantienen separadas hasta recibir aprobación.

**Corte técnico:** inspección estática del checkout en `32e4e54818dbb8a298c6e8c69c48d249e0d8c92b`. No se ejecutaron pruebas funcionales nuevas ni se verificó el estado remoto para redactar este documento.

## 3. Existe hoy: base que conviene conservar

| ID | Capacidad localizada | Evidencia principal | Límite frente al objetivo |
|---|---|---|---|
| E01 | Navegación común y página de inicio | `src/components/shell.tsx`, `src/app/(interno)/inicio/page.tsx` | No es el menú ni el inicio especializado por rol de los PDFs |
| E02 | Editor con bloques, duraciones, responsables, recursos y visibilidad pública/interna | `src/lib/editor/model.ts` | Tener campos no equivale a tener el flujo de trabajo por área |
| E03 | Guardado optimista con reversión cuando falla | `src/lib/editor/transaction.ts` | Conservar al reorganizar la interfaz; no ocultar fallos de persistencia |
| E04 | Separación de edición/publicación y revisión congelada del vivo | `src/lib/editor/model.ts`, `src/lib/live/model.ts` | La publicación independiente del repertorio todavía es otro contrato |
| E05 | Cobertura por puestos requeridos y críticos | `src/lib/staffing/coverage.ts` | La incorporación futura de participantes y grupos debe integrarse sin duplicar posiciones |
| E06 | Confirmaciones e historial del motivo de rechazo | `supabase/migrations/20261028090800_decline_reason_history.sql` | La presencia de migración no sustituye probar el flujo real; STATUS registra verificaciones anteriores |
| E07 | Agenda Todo / Mío / Mi equipo | `src/components/agenda/scoped-agenda.tsx`, `src/app/(interno)/cronograma/[id]/ver/page.tsx` | No equivale a todo el nuevo calendario ni a autorizar preparación de un área |
| E08 | Vivo con tiempos reales, ETA, adelanto/demora, comandos versionados y cierre | `src/lib/live/model.ts`, `src/app/(interno)/en-vivo/[id]/actions.ts` | Faltan las vistas y reglas nuevas por área y las partes secuenciales |
| E09 | Tomar/liberar control del vivo con auditoría | `supabase/migrations/20261028090200_live_control.sql` | Liberar deja el control sin titular; no es transferencia nominada solo a Producción asignada |
| E10 | Consulta offline acotada | `src/lib/offline/model.ts` | TTL de 7 días; hasta 10 reuniones/200 bloques. No guarda letras, cifrados, URLs ni notas privadas |
| E11 | Canciones y enlaces externos validados | `src/lib/media-links.ts`, `src/lib/editor/model.ts` | Spotify admite pista, no playlist. Biblioteca existente no equivale a U15 completa |
| E12 | Permisos granulares y restricciones de contactos | `supabase/migrations/20261021164630_editor_contact_contract.sql` | El permiso actual `manage_contacts` no es todavía la regla nueva «solo Admin» |

### Reglas existentes que no debemos perder

- Cobertura = posiciones requeridas confirmadas / posiciones requeridas. Sin posiciones: gris. Menos de 60%: rojo; 60–89%: amarillo; verde desde 90% **solo si todos los críticos están confirmados**.
- Publicado, borrador y datos privados permanecen separados; el público no recibe notas privadas ni borradores.
- Duplicar reinicia confirmaciones. Rechazo, reemplazo y actor de cambios deben conservar trazabilidad.
- El tiempo real se calcula a partir de instantes, no de contadores locales independientes.
- Realtime/Broadcast no reemplaza la lectura autorizada y versionada del servidor.
- Las subactividades actuales son paralelas, con desplazamiento y duración dentro del bloque: **no son las partes secuenciales de U6**.
- Los invitados actuales son nombre/función dentro del editor: **no equivalen al nuevo modelo de participantes y grupos confirmables**.

## 4. Aprobado por construir: la experiencia objetivo

### 4.1 Personas, áreas y privacidad

Una persona puede trabajar en Música, Sonido, Stream y Multimedia. En cada área: **Responsable, Colabora o Solo ve**. El modelo documenta un rol especial opcional: Producción, Consulta o Admin. Admin tiene facultad global, incluida conducción, sin requerir Producción adicional (A25).

La función que una persona cumple —por ejemplo, camarógrafo o pastor— no concede permisos por sí misma. Las personas sin cuenta pueden existir en el directorio y participar sin entrar a la aplicación.

| Perfil | Experiencia objetivo | Límite principal |
|---|---|---|
| Producción | Preparar reuniones, ver cobertura y áreas, participantes, pedidos, matriz y conducir el vivo | Personas en consulta; contactos privados no se abren por ser Producción |
| Responsable de área | Inicio propio, Mi área, pedidos y gestión del equipo | Puede gestionar Colabora/Solo ve de cuentas existentes; no crear cuentas ni nombrar responsables |
| Colabora | Su participación, materiales y preparación autorizada del área | No hereda facultades de publicación o conducción |
| Solo ve | Consulta del ámbito autorizado | No edición por pertenecer al área |
| Consulta / pastor | Programa, participación, material propio y pedidos habilitados | No editar programa ni conducir por ser pastor |
| Admin | Acceso global de administración, preparación y conducción, incluidos estados de área | No necesita Producción adicional; conserva validaciones de integridad/concurrencia |
| Público sin cuenta | Títulos públicos, horarios y duración; indicador de vivo previsto | Nunca nombres, canciones, notas ni bloques internos |

**Capas:** pública; información publicada de la reunión; contenido del área; datos privados. Cada área ve su indicación y la general; Producción/Admin ven todas. El bosquejo del pastor no se comparte al responder un pedido de versículos. Contactos y feedback privado quedan para Admin en el modelo objetivo, sin eliminar el acceso del autor a su propio material.

Fuentes: PDF-M pp. 1–10, 14, 26–32, 35–36; PDF-D pp. 17–19; resumen de roles y decisiones del 27/10. Los casos todavía ambiguos están en la sección 6.

### 4.2 Unidades de construcción y diferencia con lo existente

Los identificadores conservan los del roadmap. **Son 15 unidades, no 14.** La base reutilizable de la sección 3 no permite marcarlas como terminadas.

| Unidad | Resultado a construir | Diferencia y referencia |
|---|---|---|
| U1 · Áreas y ficha Admin | Roles por área; aprobar y vincular cuenta/persona; resumen de permisos | Adaptar permisos existentes con migración y RLS. PDF-M 29–30; PDF-D 17–18 |
| U2 · Menú por rol | Inicio y navegación según responsabilidades; Avisos comunes | Sustituye menú uniforme; se mantienen menús distintos por rol (A01). PDF-M 1–6, 11–14, 26, 31–32 |
| U3 · Equipo del área | Responsable agrega, cambia o quita Colabora/Solo ve de cuentas existentes | No altas de cuentas ni nombramiento de responsables. PDF-M 9; PDF-D 19 |
| U4 · Indicaciones por área | General de Producción y una por área/bloque, hasta 140 caracteres, con autor | Migrar sin perder el campo único actual; plantilla permite copiar o iniciar vacías. PDF-M 7, 10; PDF-D 8 |
| U5 · Participantes y grupos | Persona+función y grupos reutilizables con referente opcional; confirmación auditable | Con cuenta confirma persona o Producción; sin cuenta, Producción. Grupo ocupa un puesto y confirma referente o Producción. PDF-M 15–18 |
| U6 · Predefinidos y partes | Bloques simples o con partes ordenadas; persona, duración, nota e indicación por área | Bautismo trae presentación y bautismo; siguiente parte avanza dentro del bloque y la última da paso al siguiente. PDF-M 20–24 |
| U7 · Pedidos mínimos | Reunión, texto, emisor, destinatario, pendiente/respondido; primera respuesta cierra | No chat. Producción ve los de sus reuniones; acceso acotado a emisor/destinatario. PDF-M 8, 13, 35–36; PDF-D 3, 6 |
| U8 · Repertorio compartido | Compartir por responsable de Música, independiente del programa; letras para áreas | Compartir/volver a compartir avisa a las demás áreas; Multimedia ve canción y letra en preparación desde la carga (A12–A13). Un cambio que afecte a un área Lista dispara A11. Se bloquea al iniciar el vivo. Grupos/especiales entregan canción y letra a Multimedia. PDF-M 18, 27–28 |
| U9 · Material de Multimedia | Material recibido por bloque, preparado/nuevo; cambio relevante vuelve a nuevo y avisa | Es preparación y consulta, no operación de diapositivas en vivo. PDF-M 19, 24; PDF-D 13 |
| U10 · Campana | Avisos de repertorio compartido, pedido recibido/respondido y material nuevo | Ampliar avisos existentes; sin correo por estos eventos en el piloto. PDF-M 31 |
| U11 · Vivo por área | Producción en escritorio y móvil; técnica ve Ahora/Sigue y su información; colaborador «Lo tuyo» | Control autorizado de Producción asignada y Admin global; mantener un solo operador y transferencia autorizada. Modo escenario móvil documentado fuera del PDF de 19 páginas. PDF-D 9–15 |
| U12 · Público en vivo | «Ahora» en bloque público; durante interno se conserva el último público | Es el criterio aprobado, aunque su claridad merece revisión. Prueba de no filtración obligatoria. PDF-M 25; PDF-D 5, 16 |
| U13 · Matriz y calendario | Matriz Personas además de Puestos; confirmado, pendiente, no disponible, libre, no asignado | A30 precisa la interacción: tocar puesto vacío y elegir una persona disponible, excluyendo No disponibles. Calendario completo Producción/Admin, demás solo sus reuniones. PDF-M 33–34 |
| U14 · Ingreso | Pendiente con acceso solo público; primera entrada con áreas y próxima asignación | Auth/aprobación existentes no entregan automáticamente esta bienvenida. Fuente: roadmap U14 y STATUS; no está en PDF-D 19 páginas |
| U15 · Biblioteca y enlaces | Biblioteca única Coro/Música, etiquetas, sugerencias por título, guardado automático de nuevas canciones y autor | Responsable/Colabora cargan; responsable comparte. Playlist Spotify/YouTube y enlaces en notas de Música/Multimedia/Producción. PDF-M 37–40 |

### 4.3 Reglas transversales del domingo

- **Antes:** Producción ve cobertura, estado de áreas y pedidos. Puede iniciar con pendientes, mostrando advertencia y críticos sin cubrir; no convertir esa advertencia en bloqueo nuevo.
- **Preparación y publicación:** el repertorio puede compartirse antes que el programa. Cada publicación debe ser una versión reconocible; los borradores no se filtran fuera de los accesos autorizados. A12–A13 permiten a Multimedia consultar canción y letra en preparación antes de compartir, sin abrir el resto del borrador.
- **Plantillas:** copiar indicaciones es la opción prevista por defecto, con posibilidad de empezar vacías; las confirmaciones se reinician. Cambiar una plantilla no modifica reuniones anteriores automáticamente.
- **Predefinidos:** Bautismo y Santa Cena públicos; bebés, matrimonios, Ofrenda y Especial musical internos. No tienen duración fija. Santa Cena es simple; Bautismo tiene partes.
- **Material pastoral:** responder con versículos no expone el bosquejo completo. Si se consulta material externo, siguen aplicando los permisos del proveedor.
- **Biblioteca:** compartir repertorio corresponde al responsable; agregar canciones y playlist admite colaboración de Música. U15 amplía la pantalla anterior, no concede publicación a todo colaborador.
- **Enlaces:** abrir Canva/Drive/Spotify/YouTube no implica que Crono descargue contenido, lo reproduzca offline ni cambie permisos externos.
- **En vivo:** plan y real siguen separados; un solo controlador; cierre explícito. El nuevo diseño no debe perder control de versiones ni protección contra reintentos.

### 4.4 Elecciones del propietario — revisión uno a uno

**Acuerdos de producto, no funciones implementadas.** El propietario eligió cada punto en conversación y autorizó registrarlos. Se conservan los identificadores de esta ronda para futuras referencias.

| ID | Elección confirmada | Alcance |
|---|---|---|
| A01 | Menú distinto para cada rol | Se mantiene la dirección de los PDFs. No se adopta el menú global estable propuesto por Códex |
| A02 | Opción A del comparativo: pantallas específicas por rol | Producción y cada área tienen su pantalla de trabajo. No se adopta la propuesta B de estructura común de reunión con pestañas. Siguen siendo los mismos datos de la reunión, con permisos acotados |
| A03 | Bloques simples y partes opcionales | Crear con título y duración; «Dividir en partes» cuando haga falta, por ejemplo Bautismo. No se eliminan responsables, material ni indicaciones |
| A04 | Preparación del área: Pendiente / Lista / No interviene | Separada de cobertura de personas. Una indicación vacía no convierte automáticamente al área en pendiente |
| A05 | Pedidos: Pendiente / Respondido | La preparación del material se controla aparte, en Multimedia. Responder un pedido no equivale a terminar el material |
| A06 | Resumen de cambios desde la última visita | Mostrar cambios en horarios, asignaciones o material únicamente dentro de lo que la persona puede consultar |
| A07 | Aviso de desconexión y última actualización | Mostrar «Sin conexión · viendo la última versión guardada», con hora de actualización; no prometer contenido que el offline actual no guarda |
| A08 | Mantener detección de cruces y excepción con motivo | Avisar sobre tareas simultáneas de una persona y permitir continuar con motivo. Reafirma una regla del proyecto; no se presenta como capacidad nueva verificada |
| A09 | «Ir a mi próxima participación» | Acceso directo al próximo bloque donde participa la persona, sin recorrer todo el programa |

### 4.5 Preparación de áreas y repertorio — acuerdos posteriores

Estos acuerdos precisan U8–U10 y A04. Son decisiones de producto autorizadas para documentar, **sin implementación**.

| ID | Acuerdo confirmado | Regla |
|---|---|---|
| A10 | El responsable del área cambia su estado | Elige Pendiente / Lista / No interviene. Producción consulta esos estados, pero no los modifica manualmente |
| A11 | Revisión automática ante cambios que afecten al área | Si el área estaba Lista, vuelve automáticamente a Pendiente y se avisa al responsable mostrando qué cambió. No se borra su trabajo; el responsable revisa y vuelve a marcar Lista. No se dispara por cualquier cambio ajeno al área |
| A12 | Multimedia ve las canciones desde su carga | Canciones cargadas o modificadas por el responsable o un colaborador de Música son visibles para Multimedia sin esperar a «Compartir repertorio». Se identifican como «En preparación». Las demás áreas esperan al repertorio compartido |
| A13 | Acceso anticipado limitado a canción y letra | Multimedia ve canción y letra; cifrados y notas internas siguen únicamente en Música. Esta excepción no abre el resto del borrador musical ni otros datos privados |
| A14 | Solo el responsable de Música comparte | Responsable y Colabora pueden cargar/editar canciones, pero únicamente el responsable comparte el repertorio con las demás áreas |
| A15 | Aviso detallado al volver a compartir | El aviso muestra qué canciones se agregaron, quitaron o cambiaron; no se limita a «El repertorio cambió» |

**Ejemplo A11:** Multimedia estaba Lista; Música reemplaza una canción que afecta sus letras a proyectar. Multimedia vuelve a Pendiente y recibe un aviso como «Se reemplazó la canción X por Y». Su responsable revisa el material y vuelve a marcar Lista.

**Preparación no es publicación:** A12–A13 autorizan consulta anticipada de canción y letra exclusivamente para Multimedia; no publican automáticamente el repertorio para las demás áreas ni para el público. A11 no concede a Producción permiso manual para cambiar el estado.

**Precisiones posteriores:** A36 resuelve la salida de No interviene al aparecer trabajo; A37–A39 definen cambios de Sonido, Stream y Música; para Multimedia se acordaron canción, letra y material visual, no notas privadas de Música. A40 define el contenido compartido. Sigue pendiente el detalle técnico de comparación; no se modifica la congelación del vivo.

### 4.6 Administración y tareas de preparación por área

Acuerdos confirmados después de la primera revisión. Son reglas futuras del producto; no están implementadas.

| ID | Acuerdo | Regla |
|---|---|---|
| A16 | Admin puede hacer todo | Incluye conducir el vivo y cambiar estados de preparación de áreas. No necesita además el rol Producción. Esto describe el objetivo elegido, no todos los detalles del permiso Admin actual en código |
| A17 | No interviene | Si un área no tiene tareas para esa reunión, su responsable puede marcarla No interviene. Admin también puede cambiar ese estado según A16 |
| A18 | Tareas procedentes de plantillas | Al crear una reunión desde una plantilla, se copian las tareas necesarias, pero vacías: sin asignaciones ni estado completado. Quitar una tarea de esa reunión no la borra de la plantilla original |
| A19 | Responsable del área mantiene sus tareas | Puede agregar/quitar tareas para la reunión y asignarlas; colaboradores marcan como listas las tareas que tienen asignadas. Admin conserva facultad global según A16 |
| A20 | Tarea ligada a la reunión | No tiene fecha límite propia. Tiene título y nota opcional |
| A21 | Asignación de varias personas con una responsable | Puede haber varias personas asignadas a una tarea; se designa una persona responsable de confirmar que terminó |
| A22 | Cambiar tarea completada reinicia su estado | Si se modifica una tarea ya Lista, vuelve a Pendiente y avisa a las personas asignadas |
| A23 | Visibilidad y facultad de marcar | Colaboradores ven todas las tareas de su área; solo pueden marcar listas aquellas que tienen asignadas |
| A24 | Aviso de asignación | Al asignar o quitar a una persona de una tarea, se le avisa |

**Flujo acordado:** el responsable define las tareas necesarias para la reunión. La plantilla puede proponerlas, copiándolas sin asignaciones ni completado; el responsable puede quitar o ajustar las de esa instancia sin alterar la plantilla. Las tareas llevan título y nota opcional, se asignan a una o varias personas y tienen una responsable de cierre. La persona responsable de la tarea confirma que quedó Lista. Una edición posterior la reinicia a Pendiente y avisa a las asignadas. Al completar las tareas requeridas, el área puede quedar Lista; si no se requiere trabajo, queda No interviene. Responsable de área y Admin pueden cambiar el estado global; Producción lo consulta. Colaboradores ven las tareas del área, pero marcan solo sus asignadas.

**Pendiente de precisar:** qué ediciones cuentan como cambio que reinicia la tarea; cómo se identifica qué tareas son «necesarias» versus opcionales; quién puede marcar una tarea completada si la persona responsable no tiene cuenta. No inventar tareas obligatorias para áreas sin trabajo.

**Precisiones confirmadas en la revisión de tareas:** el responsable distingue Necesaria/Opcional; solo las necesarias condicionan el estado automático. Cambiar descripción, material o personas asignadas de una tarea Lista la reinicia a Pendiente con aviso. Quien es responsable de la tarea confirma su cierre; figurar como colaborador no concede por sí solo la facultad final de cierre. Producción cubre casos sin cuenta/extras (A35), con facultad global de Admin. Estas precisiones no autorizan al responsable del área a editar cuentas ni al colaborador a gestionar asignaciones.

### 4.7 Revisión de permisos, matriz, piloto y versiones

Acuerdos del siguiente tramo de revisión, confirmados por el propietario. Son decisiones funcionales, no implementación.

| ID | Acuerdo confirmado | Regla |
|---|---|---|
| A25 | Facultad global de Admin | Admin puede hacer todo, incluido conducir el vivo y cambiar estado de áreas; no requiere rol Producción adicional |
| A26 | Responsable y Admin cambian el estado global del área | Producción solo consulta. Colabora marca Lista las tareas asignadas, no el estado global del área |
| A27 | Acceso a reunión por tarea | Pertenecer a un área no abre todas las reuniones. Una tarea asignada da acceso a la información de esa área en esa reunión aunque la persona no tenga otra asignación |
| A28 | Material privado pastoral | El pastor ve su material privado propio; Admin puede acceder como permiso global; los demás no |
| A29 | Ajuste +3 min en vivo | Afecta al tiempo real y ETA, no modifica lo planificado; mostrar desfase visible respecto del horario programado |
| A30 | Matriz: elegir persona para puesto vacío | Al tocar el puesto vacío, mostrar personas disponibles para asignarlo; excluir personas No disponibles |
| A31 | Primera prueba | Participan Admin, Producción y responsables de equipo |
| A32 | Se usan ambos PDFs | «Menú por rol actualizado» y «Domingo por área» son referencias de producto; no se elige uno en detrimento del otro |
| A33 | Escenario pastoral | El pastor ve el modo escenario en su celular dentro de la reunión |
| A34 | Repertorio con versiones publicadas | Tras compartir, las demás áreas conservan esa versión hasta que el responsable vuelva a compartir; Multimedia puede ver la canción/letra nuevas «En preparación» |
| A35 | Tarea para persona sin cuenta o caso extra | Producción confirma y marca «Listo · Producción» los casos sin cuenta y lo extra/fuera de tareas asignadas a equipos armados |
| A36 | Cambios afectan solo al área pertinente | Solo el área afectada vuelve a Pendiente. Si se agrega trabajo a un área No interviene, vuelve a Pendiente |

El ajuste A29 acompaña al reloj real; nunca debe cambiar silenciosamente el programa publicado. La selección de personas en A30 es desde el **puesto vacío**; no es tocar a una persona Libre para elegir puesto, como se había supuesto antes.

**No se abre ningún módulo nuevo en esta ronda.** A06, A07 y A09 son mejoras aprobadas para integrar en las experiencias existentes; no se crean U16–U18 ni se altera silenciosamente el orden del roadmap. A03–A05 precisan el comportamiento objetivo. Quedan por definir en diseño técnico los mecanismos de comparación de cambios, la conducta sin copia offline disponible y la ubicación exacta del acceso a la próxima participación.

El wireframe comparativo A/B fue un esquema conceptual de navegación, no una captura de la app ni un reemplazo de los PDFs. La elección A no amplía permisos ni autoriza implementar.

### 4.8 Cambios por área, versiones y programa para compartir

Acuerdos confirmados en la siguiente revisión. **Solo alcance de producto; no se implementó generación de PDF ni envío.**

| ID | Acuerdo | Regla |
|---|---|---|
| A37 | Sonido vuelve a Pendiente | Cambios en indicaciones de Sonido o asignaciones de su equipo reinician el área |
| A38 | Stream vuelve a Pendiente | Cambios en sus indicaciones o asignaciones reinician el área |
| A39 | Música vuelve a Pendiente | Cambios de repertorio, cifrados o indicaciones de Música reinician el área |
| A40 | Contenido de versión compartida | Se comparte una copia de canciones, orden, letras y playlist. Las demás áreas mantienen esa copia hasta volver a compartir; cifrados y notas internas quedan en Música. Multimedia conserva el acceso anticipado de A12–A13 |
| A41 | Referencia de Domingo por área | Se usan ambos PDFs; para Domingo por área manda el PDF de 19 páginas. Pantallas agregadas en versiones ampliadas son complementarias y no quedan aprobadas automáticamente |
| A42 | Compartir programa antes del piloto | Incluir generación de PDF/archivo y enlace para compartir manualmente por WhatsApp. No autoriza integración, automatización ni API de WhatsApp |
| A43 | Dos documentos distintos | PDF público con bloques públicos; PDF del equipo con todos los bloques, incluidos internos, fecha/horarios, duración y personas asignadas. No incluye notas, indicaciones de área ni datos privados como contactos o feedback. Los nombres asignados son la excepción expresamente autorizada para el PDF del equipo |
| A44 | Configurar y previsualizar desde la aplicación | Permitir configurar el PDF y previsualizarlo; para el del equipo, agregar título y logo. Tras la vista previa: Descargar, Imprimir y Compartir |
| A45 | Quién genera los PDFs | Solo Admin y Producción generan tanto el PDF público como el del equipo |
| A46 | Identificación del PDF del equipo | Incluir la marca «Uso interno». La marca no impide reenviar o copiar el archivo fuera de la aplicación |
| A47 | PDF del equipo solo publicado | Se genera únicamente desde el programa publicado, nunca desde un borrador |
| A48 | Identificar el momento de exportación | Incluir fecha y hora de generación para distinguir archivos si luego cambia el programa |
| A49 | Configuración del PDF del equipo | Logo, título personalizado y personas asignadas se pueden mostrar u ocultar. Bloques, horarios y duración permanecen siempre |

**Límite de privacidad:** el documento del equipo no es el programa público. Generar un archivo con bloques internos y nombres es una exportación restringida a Admin/Producción, no una ampliación del acceso anónimo. No se aprobó un enlace anónimo con el contenido interno del PDF del equipo. La función Compartir depende de lo permitido por el navegador/dispositivo; debe permitir descargar el archivo para enviarlo manualmente.

**Fuera de aprobación automática:** la maqueta visual PDF/enlace ilustra opciones, pero sus datos de ejemplo y detalles de estilo no son reglas funcionales. El PDF es un archivo estático; no se promete actualización en vivo de un archivo descargado.

**Precisiones confirmadas:** A47 limita el PDF del equipo al programa publicado; A48 incluye fecha/hora de generación y A49 fija los campos configurables. El enlace público mantiene las restricciones anónimas existentes; no reutilizar la exportación del equipo como respuesta pública. El identificador técnico de versión y la implementación del render/export quedan para el diseño técnico.

### 4.9 Dirección visual elegida y ejemplo móvil

La implementación solicitada quedó pausada por el propietario para revisar primero el sistema de diseño con Impeccable. Se generaron ejemplos visuales, no pantallas funcionales.

| ID | Elección | Alcance |
|---|---|---|
| A50 | Gris cálido + coral | Se descarta azul petróleo. Dirección propuesta: fondo #F3F0ED, panel #FFFFFF, texto #302D2B, acento #C75245, selección #FBE8E3. Colores de cobertura y estados conservan su semántica; validar contraste antes de implementar |
| A51 | Dos superficies de ejemplo | Cronograma y conducción en vivo de Producción, primero escritorio y luego adaptación móvil basada en los PDFs. No diseñar todos los wireframes por adelantado |
| A52 | Vivo móvil con menos información | Ahora arriba; Sigue debajo, grande, con su nota visible sin desplegarla. Otra información secundaria queda plegada. La elección es de jerarquía, no aprobación literal de todos los textos/datos ficticios de la imagen |
| A53 | Cronograma durante el vivo | Los bloques cerrados se contraen y pueden volver a desplegarse. No cerrarlos ni contraerlos solo por alcanzar la hora prevista. Los futuros no se contraen automáticamente por esta regla |

**Revisión del 28/10/2026:**

- **A54 · Tareas:** elegida B (tareas primero), con resumen de pendientes de tamaño intermedio parecido al de C, no tan grande como A. Referencia: `.impeccable/mocks/decision/crono-mobile/jerarquia-tareas-media-v2.png`.
- **A55 · Inicio de Producción:** composición aprobada con próxima reunión, cobertura de puestos, preparación de áreas y pendientes separados. Se aumenta solo la fuente de «Abrir reunión», sin agrandar botón ni recuadro. Referencia: `.impeccable/mocks/decision/crono-mobile/inicio-produccion-media-v3.png`.
- A y C permanecen como alternativas no elegidas. Los ejemplos contienen datos ficticios; la aprobación es de composición/jerarquía y no de cada icono o dato incidental ni del código de la aplicación.

**Estado:** dirección de color y jerarquía móvil elegidas. No implica un sistema de diseño completo documentado ni aprobación de todos los detalles de escritorio; tampoco autoriza reanudar implementación sin la revisión visual que el propietario pidió primero.

### 4.10 Campos elegibles del PDF del equipo — 28/10/2026

**A56 · Selección explícita del propietario:** los siguientes campos se ofrecen para elegir qué mostrar. Que estén disponibles no significa que se activen todos ni que sus valores iniciales estén definidos.

| Grupo | Opciones elegidas |
|---|---|
| Encabezado | Logo; nombre de iglesia; tipo de reunión; fecha; hora de inicio y finalización prevista; duración total del programa |
| Bloques | Nombre; hora de inicio; hora de finalización prevista; duración; personas asignadas; función; subactividades; títulos de canciones (sin letras/cifrados); numeración de bloques |
| Pie | Fecha y hora de generación; identificación de la versión publicada; marca «Uso interno»; enlace al programa público |

Esta selección **reemplaza la restricción de configuración de A49** (logo/título/personas opcionales y bloques/horarios/duración siempre visibles): estos campos elegidos se vuelven configurables. A48 y la marca de A46 se conservan como campos disponibles, ahora elegibles para mostrar. El título personalizado de A44/A49 ya existía como acuerdo; no se vuelve a incluir automáticamente en esta selección posterior: queda por confirmar si permanece. Lugar, equipo/área responsable, etiqueta público/interno y partes del bloque no fueron seleccionados en esta ronda; no se consideran nuevos campos aprobados. «Enlace» no aprueba automáticamente un QR.

Se mantiene **solo programa publicado**, sin notas, indicaciones de área, contactos, feedback ni borradores. Subactividades se refiere a las subactividades del programa: no equivale a aprobar la opción de mostrar todas las partes secuenciales. El enlace elegido sigue siendo al programa público, no un enlace anónimo al PDF interno. El PDF público mantiene su propia lista segura y no hereda personas/subactividades internas/canciones por compartir componentes de configuración.

**Precisado después:** A57 define la selección por defecto. Falta definir qué sucede si se desactivan todos los campos de contenido. No se implementó esta pantalla ni la exportación.

### 4.11 Selección por defecto del PDF del equipo — 28/10/2026

**A57 · Campos activados por defecto**, confirmados por el propietario, quien aclaró que cada bloque debe mostrar **ambas horas: inicio y finalización prevista**.

| Grupo | Activados por defecto |
|---|---|
| Encabezado | Título, tipo de reunión, fecha, hora de inicio, hora de finalización prevista y duración total |
| Cada bloque | Nombre, hora de inicio, hora de finalización prevista, duración, personas asignadas y función |
| Pie | Fecha de generación y marca «Uso interno» |

El título queda expresamente incluido por esta elección posterior (resuelve la duda de A56). Logo, nombre de iglesia, subactividades, títulos de canciones, numeración de bloques, identificación de versión publicada y enlace siguen disponibles para elegir, pero no están activados por defecto. La versión publicada continúa siendo la fuente obligatoria aunque su identificador no se imprima. Todos los campos elegibles pueden modificarse antes de generar. Este preset es para **PDF del equipo**, no para la salida pública: allí nunca se habilitan personas ni bloques internos por herencia de configuración.

La fecha de generación es el dato expresamente elegido en el preset; el formato de fecha/hora de ese campo se precisará al diseñar el documento. No se aprobó mostrar datos de ejecución real en lugar de horarios previstos. Solo documentación; exportación no implementada.

### 4.12 Configuración de PDF y detalle de tarea — revisión del 28/10/2026

- **A58 · Configuración PDF:** continuar con grupos plegables Encabezado, Bloques y Pie, con el preset A57 y un grupo abierto a la vez. Referencia `.impeccable/mocks/decision/crono-mobile/compartir-programa-config-v2.png`.
- **A59 · Detalle de tarea:** aprobada la jerarquía título/instrucción, personas y acción de cierre. Ejemplo de Sofía como responsable de tarea con rol Colabora: puede marcar su tarea Lista, sin modificar el estado global del área ni gestionar asignaciones. Referencia `.impeccable/mocks/decision/crono-mobile/detalle-tarea-media.png`.
- La adaptación inicial de lista y detalle a escritorio se presentó para revisión y se aprobó después con el ajuste A60: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-media.png`. Su ejemplo usa Colabora y no concede los botones de gestión del responsable del área.
- Solo maquetas y documentación; no implementación.

**Implementación (28/10/2026, PR sin fusionar):** A42–A49 y A56–A58 se construyeron en `/cronograma/[id]/compartir`. Ver [STATUS.md](STATUS.md) para el mapeo de permisos supuesto y la regla de campos apagados.

### 4.13 Navegación de escritorio — 28/10/2026

**A60 · Distribución de tareas en escritorio aprobada:** lista a la izquierda y detalle a la derecha. El propietario pidió eliminar «Más» del menú de escritorio, aprovechando el espacio para mostrar las opciones autorizadas del rol directamente; no ampliar permisos. En móvil se conserva «Más». Se agrupan opciones de configuración sin ocultarlas tras un desbordamiento genérico.

Referencia ajustada: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-media-v2.png`. El ejemplo es Colabora en Sonido: acceso a sus reuniones/calendario/disponibilidad y configuración personal, no gestión de personas ni del área. Solo decisión visual, sin implementación.

### 4.14 Consolidación del sistema de diseño — 28/10/2026

A pedido del propietario se consolida [DESIGN.md](../DESIGN.md), como semilla de la dirección visual ya elegida, con paleta objetivo (retirado del árbol; ver [DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)). No se cambian los acuerdos A50–A60 ni se aplican colores al código. Medidas, temas, estados, contraste y catálogo de componentes deben verificarse al implementar; después se extraerá el sidecar Impeccable del sistema efectivo. Esta documentación no levanta la pausa de implementación.

### 4.15 Cambio de acento: azul del PDF — 28/10/2026

**A61 · Última elección del propietario:** usar el azul convencional de los PDFs, no el coral ni el petróleo de la app. Se conservan componentes, jerarquía y colores semánticos de estado. Esto sustituye el acento coral de A50; los acuerdos de estructura A51–A60 siguen vigentes.

Muestreo de imágenes incrustadas: el azul dominante en Menú por rol actualizado p.11 y Domingo por área p.10 es `#1B4F89`. Es evidencia del color de los PDFs, no extracción de una variable CSS original. Se propone lateral claro `#EDF3F9` y selección `#DCE8F5`; estos dos tonos siguen pendientes de confirmación. Referencia: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-azul-pdf.png`.

La documentación de intención señala el cambio; no se aplican colores a la app.

### 4.16 Lateral con fondo unificado — 28/10/2026

**A62 · Elección del propietario:** el lateral comparte el mismo fondo que el resto de la aplicación (`#F3F0ED`), sin superficie azul independiente. Sustituye el lateral claro propuesto en A61. Se conserva el acento azul del PDF `#1B4F89`, paneles blancos y colores semánticos de estado. El tinte de selección azul suave sigue siendo una propuesta; no equivale a colorear todo el lateral.

Referencia actualizada: `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-azul-fondo-unificado.png`. Solo imagen y documentación; sin cambios de CSS/app.

### 4.17 Tema oscuro aprobado — 28/10/2026

**A63 · Elección del propietario:** aprobada la propuesta oscura, manteniendo componentes/jerarquía y el mismo fondo carbón para lateral y contenido. Fondo objetivo `#191B1F`, panel `#24272D`, texto `#EDF0F3`, secundario `#B5BDC7`, acción azul del PDF `#1B4F89`, azul legible sobre oscuro `#A9C9F2` y selección `#263B55`. Los estados conservan significado verde/amarillo/rojo y etiquetas.

Referencia `.impeccable/mocks/decision/crono-mobile/tareas-escritorio-oscuro-propuesta.png`, con sidecar de aprobación. Estos son valores de intención usados en la muestra, no tokens extraídos de una implementación nueva. Antes de aplicarlos deben comprobarse contraste, foco, estados y renderizado móvil. Nunito Sans se verificó en el código existente; no se hicieron pruebas reales en iPhone/Android. La aprobación es visual y no levanta la pausa de implementación.

### 4.18 Cabecera de publicado/borrador y detalle de bloque — 28/10/2026

**A64 · Pedido explícito:** solo en las vistas de cronograma publicado y borrador, reducir el logo y reemplazar avatar/foto por el nombre de quien usa la app para ganar espacio vertical. No aplicar esta reducción a todas las pantallas por inferencia.

**Propuesta todavía sin aprobar:** al tocar un bloque publicado, abrir ficha inferior de consulta sin abandonar el cronograma. Horario previsto, duración, participantes e indicaciones según permisos; Producción/Admin pueden consultar las áreas autorizadas por su alcance global y el resto solo su contenido permitido. El público anónimo sigue limitado a títulos/horarios/duración. No editar el snapshot: acción de edición lleva al borrador solo si la persona está autorizada. Corrección posterior A65: no incorporar consola, cronómetros ni estados operativos a esta consulta publicada por inferencia. El vivo se abre por una entrada distinta.

La maqueta muestra un bloque programado antes del vivo, no un estado real en ejecución. Referencia `.impeccable/mocks/decision/crono-mobile/publicado-borrador-cabecera-ficha.png`. Solo diseño y documentación; el diagrama de roles pedido por el propietario sigue pendiente para después de esta revisión.

### 4.19 Publicado, borrador y En vivo separados — cierre A65

**A65 · Aclaración explícita del propietario:** Calendario/elegir reunión abre el cronograma publicado de esa reunión autorizada, incluida la consulta de reuniones en preparación o próximas según permisos. Esa vista no se transforma automáticamente en la consola operativa si la reunión ya está transcurriendo. Editar abre el borrador separado; guardar no publica. La operación se abre desde «En vivo», usando las pantallas que ya se iteraron (Ahora arriba, Sigue grande debajo, nota visible y controles autorizados).

Se corrige la propuesta anterior de agregar tiempo real y operación en la ficha del cronograma publicado: **no está aprobada**. El detalle publicado es consulta de esa versión y sus datos autorizados. La ficha inferior como mecanismo visual de consulta queda pendiente de aprobación. Contraer bloques cerrados pertenece al seguimiento del vivo; no impone cierre o transformación por hora a la consulta del calendario. «Publicado» tampoco equivale a «público»: Producción puede consultar bloques internos publicados, pero el anónimo nunca los recibe.

El diagrama por roles con imagen quedó solicitado y pendiente. Cierre de esta sesión: documentar todo; **implementar en otro momento**, con autorización nueva.

### 4.20 Diagramas explicativos entregados — 28/10/2026

A pedido posterior del propietario se generaron [dos láminas](producto/diagramas/crono-roles-2026-10-28/README.md): grafo por roles y mapa de la app en ocho paneles, siguiendo el formato visual de su imagen adjunta, no sus funciones musicales. Incluyen fuente editable, procedencia de imágenes y manifest. Las versiones finales de esta entrega son `01-grafo-por-roles-v2.png` y `02-mapa-app-ocho-paneles-v2.png`.

Se conservan A01–A65: no es un nuevo acuerdo funcional ni una implementación. Se distinguen base en código y objetivo por construir. Se corrigieron textos para no conceder gestión de cuentas a un responsable de área ni publicación abierta a todos; las rutas de repertorio temprano/compartido quedan separadas. No se investigó Reddit/GitHub. El pendiente de **generar** el grafo queda cumplido; cualquier revisión del propietario sigue abierta. La implementación continúa postergada.

## 5. Postergado o reemplazado

### 5.1 Postergado: no construir por inferencia desde una pantalla

| ID | Alcance fuera de esta etapa | Aclaración |
|---|---|---|
| P01 | Pases temporales, productor temporal y conducción por tramos | No confundir con pertenencia permanente al equipo ni control único actual |
| P02 | Escenario como área/módulo independiente y cues | El modo visual escenario del celular no reactiva todo ese módulo |
| P03 | Correo por área/publicación | Los nuevos avisos del piloto son internos; no elimina otras reglas previas de feedback/email |
| P04 | Chat, derivación y adjuntos en pedidos | U7 es deliberadamente mínimo |
| P05 | Publicación autónoma completa de cinco áreas y permisos temporales por encuentro | El repertorio independiente es el recorte explícito actual, no autorización general |
| P06 | Integraciones WhatsApp, Google OAuth y ProPresenter sin aprobación nueva | Un botón dibujado o un enlace compartible no autoriza integración. No se modifica una configuración existente por este documento |

Fuentes: fuera del piloto del roadmap, resumen de roles, plan del 26/10 y límites del proyecto. Funciones musicales avanzadas o automatizaciones visuales no se agregan al piloto por parecer compatibles con el diseño.

### 5.2 Reemplazado: dirección nueva, migración todavía pendiente

| ID | Criterio anterior | Dirección que lo reemplaza |
|---|---|---|
| R01 | Menú uniforme | Navegación por rol/área (U2) |
| R02 | Indicación única para el vivo | General + indicación de cada área, migrando sin pérdida (U4) |
| R03 | Pedidos completamente congelados | Pedidos mínimos descongelados (U7); extensiones siguen fuera |
| R04 | Restricción a pistas individuales como alcance de repertorio | Playlist adicional aprobada (U15); el validador actual todavía no la admite |
| R05 | Publicación del programa como único hito compartido | Repertorio con publicación independiente (U8); no se elimina publicación general |
| R06 | Matriz centrada solo en puestos | Sumar Personas, no quitar Puestos (U13) |

Las decisiones detalladas C01–C62 no se consideran descartadas en bloque: cualquier contradicción debe resolverse por tema. Tampoco deben leerse pendientes históricos como prueba de que una capacidad reciente siga ausente del código.

## 6. Por resolver antes de implementar cada unidad

| ID | Discrepancia o pregunta | Cómo tratarla por ahora |
|---|---|---|
| D01 | Se define un rol especial opcional, pero PDF-M 5 suma Admin + Producción | Resuelto por A25: Admin puede todo sin rol Producción adicional |
| D02 | Pertenecer a un área, estar asignado al domingo y poder prepararlo no son lo mismo | Resuelto por A27: pertenencia no da acceso a todas las reuniones; tarea asignada da acceso al contenido del área en esa reunión |
| D03 | Capa Privada se resume como Admin, pero pastor consulta su material propio | Resuelto por A28: pastor ve material propio; Admin también; demás no |
| D04 | Texto genérico de visibilidad menciona indicaciones compartidas | Para el objetivo usar regla específica general+propia; comprobar todas las superficies antes de implementar |
| D05 | PDF-M 20 muestra Compartir repertorio junto al editor de Producción | Resuelto por A14/A25: responsable de Música y Admin global; no Producción por sí sola ni Colabora |
| D06 | PDF-M 23 muestra «+3 min» | A29 exige ajuste de tiempo/ETA, plan intacto y desfase visible. Falta traducir a extensión/instantes y auditoría sin inventar tiempo real transcurrido |
| D07 | «Tocar Libre asigna» en matriz | Resuelto por A30: tocar puesto vacío muestra personas disponibles; quienes están No disponibles se excluyen |
| D08 | Preparación del área frente a cantidad de indicaciones/material | A26 permite responsable/Admin; Producción consulta. A36–A40 precisan invalidación por área; tareas necesarias y responsables según A19–A24 y acuerdos posteriores. Falta contrato técnico de estados/manual/automático |
| D09 | Roadmap ubica U1–U15 antes del piloto; plan anterior proponía validación más temprana | A31 define participantes; A42 agrega PDF/enlace antes del piloto. El propietario pidió construir lo acordado y probar, pero luego postergó explícitamente la implementación. Orden técnico fino pendiente, no reducir alcance por suposición |
| D10 | PDF-D tiene 19 páginas; STATUS registra 20 y luego 25 pantallas | Resuelto por A32 y A41: usar ambos PDFs; para Domingo por área el PDF de 19 páginas es referencia y las ampliaciones son complementarias, no aprobadas automáticamente |
| D11 | Referencias a pantalla de escenario para pastor y a modo escenario celular | Resuelto por A33: modo escenario del pastor en su celular, dentro de la reunión |
| D12 | Biblioteca compartida y material que cambia después de marcar preparado | Resuelto en producto por A11–A15, A34–A40: copia compartida de canciones/orden/letras/playlist, acceso anticipado de Multimedia y reinicio del área afectada según cambios acordados. Precisar contratos técnicos de versionado sin cambiar estas reglas |

## 7. Devolución y seguimiento de sugerencias de Códex

Las sugerencias sin acuerdo explícito siguen pendientes; elegir algunas no aprueba el resto.

**La dirección es coherente:** pasar de gestionar un cronograma a que cada persona prepare y viva el domingo desde su responsabilidad. La base de publicación, cobertura y vivo es aprovechable; no se justifica reescribirla solo porque cambie la navegación.

| ID | Sugerencia | Motivo |
|---|---|---|
| S01 | Menú global estable y selector de contexto | **No elegido**: A01 mantiene menús distintos por rol |
| S02 | Separar cobertura, preparación y publicación | A04 confirma preparación separada de cobertura; no se votó una presentación nueva de publicación |
| S03 | Mostrar ausencia de intervención necesaria | **Aprobado como «No interviene»** en A04 |
| S04 | Revisar la etiqueta pública «Ahora» durante bloques internos | Mantener el último público es la regla actual, pero podría parecer que sigue ocurriendo; cambiarla requiere aprobación |
| S05 | Separar pedido respondido de material preparado | **Confirmado en A05**: preparación aparte en Multimedia |
| S06 | Permitir buena consulta de técnica también en escritorio | Mobile-first no tiene por qué convertirse en prohibición de escritorio |
| S07 | Estados de guardado, error, sincronización y resumen de cambios | **A06 y A07 aprueban resumen de cambios y aviso offline**; el resto no recibió aprobación nueva en esta ronda |
| S08 | Validar un recorrido pequeño completo con usuarios antes de ampliar todo | Reduce riesgo de construir 15 unidades sobre supuestos de uso sin comprobar |
| S09 | Separar componentes grandes al implementar las nuevas experiencias | Facilita permisos y pruebas; no es evidencia de un fallo ni autorización para refactor ahora |

## 8. Cómo convertir esta base en trabajo sin perder control

1. Elegir una unidad y resolver únicamente sus preguntas D## bloqueantes.
2. Definir casos de uso, permisos y estados: carga, vacío, éxito, error, conflicto y desconexión cuando corresponda.
3. Comparar PDF, contrato de datos y código; indicar qué se reutiliza y qué cambia.
4. Diseñar migración reversible/segura cuando corresponda, sin datos reales en semillas.
5. Implementar solo con autorización posterior. Verificar lint, typecheck, tests, build, permisos/RLS y E2E móvil/escritorio según alcance.
6. Registrar evidencia concreta antes de mover de «por construir» a «existe»: archivos, pruebas y entorno. Despliegue y validación con personas son hitos diferentes.
7. Actualizar este documento y STATUS con cada avance real, manteniendo decisiones y antecedentes trazables.

### Criterios que cruzan todas las unidades

- El invitado público nunca recibe campos internos aunque la interfaz no los dibuje.
- Los cambios de roles se autorizan en servidor/RLS, no solo ocultando botones.
- Cambiar o compartir material no debe modificar silenciosamente una versión congelada.
- Reintentos, dos operadores y respuestas concurrentes no pueden duplicar acciones ni perder datos.
- Cobertura crítica, confirmaciones, rechazo/reemplazo, edición táctil/accesible y cierre del vivo conservan pruebas específicas.
- PWA y offline se prueban con el contenido realmente admitido; no se promete música offline por tener canciones online.

## 9. Registro de esta versión

- **Cierre 28/10/2026:** A50–A65 y sistema visual consolidados; se corrigen resúmenes de Admin, matriz y compartido. A65 separa publicado/borrador/vivo. Referencias y PDFs archivados sin cambiar originales; continuidad documentada. Implementación postergada.

- **Cierre de configuración de PDF del 27/10/2026:** A47–A49: solo publicado, fecha/hora de generación y selección de logo/título/personas; bloques/horarios/duración fijos. Sin implementación.

- **Última revisión del 27/10/2026:** A37–A46 registran cambios por área, versiones compartidas, referencias visuales y exportación pública/del equipo antes del piloto. Solo documentación.

- **27/10/2026:** creada la unificación con la selección de fuentes aprobada por el propietario.
- **Revisión posterior del 27/10/2026:** registradas A01–A09, elegidas una a una; actualizado el estado de S01–S03, S05, S07 y D08. Sin implementación.
- **Segunda ronda del 27/10/2026:** registradas A10–A15 sobre estados, revisión automática con aviso detallado, acceso anticipado de Multimedia y repertorio compartido por el responsable; y A16–A24 sobre facultades de Admin y tareas por área/plantilla/asignación. Actualizadas U8, D08 y D12 para reflejar los acuerdos.
- Cambios documentales: unificación, índice y nota de estado.
- No se modificó código de aplicación, SQL, permisos, datos ni PDFs. Se generó un wireframe comparativo conceptual A/B para decidir; no reemplaza los originales. No se ejecutó deploy ni push.
- Las pruebas citadas por documentos anteriores son históricas; esta entrega valida estructura documental, no funcionamiento nuevo.

## Key Learnings:

1. Los PDFs seleccionados describen el objetivo; el código local determina qué existe, y ambos deben compararse sin confundir diseño con implementación.
2. El roadmap contiene 15 unidades; varias reutilizan bases actuales, pero eso no significa que sus experiencias por rol estén construidas.
3. Partes secuenciales, participantes confirmables y publicación independiente del repertorio son contratos nuevos, no simples cambios de etiqueta.
