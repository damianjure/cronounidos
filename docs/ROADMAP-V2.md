# Roadmap v2 — una reunión, distintas mesas de trabajo

**Fecha:** 23/10/2026. **Estado:** dirección prioritaria aprobada por el propietario; plan técnico propuesto, implementación no iniciada.

> **Actualización 05/11/2026:** el cierre local de los arreglos de auditoría UX (slices 0–9) es trabajo de mantenimiento independiente; no inicia ni marca como hechas las unidades V2-0–V2-6. Ver el estado de entrega y sus pendientes de certificación en [STATUS.md](STATUS.md).

> **Precisiones del 26/10/2026:** [módulos, roles y permisos](producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026) amplía la definición a Pastor, Escenario/backline y producción temporal. El propietario confirmó productores múltiples que conducen/habilitan conducción, designación temporal por administración/productores autorizados y pedidos del pastor directos al equipo sin edición/aprobación del programa. Incorporar estos contratos en V2-0 antes de diseñar permisos/vistas/cues; lista/nombres de módulos, vigencias, cierre y protocolo fino siguen por decidir. No inicia implementación ni convierte el plan técnico previo en contrato cerrado; [DECISIONS](DECISIONS.md) separa los criterios confirmados.

Evolucionar Crono US para que cada persona sepa qué debe hacer y cuándo, reutilizando el cronograma, permisos y motor en vivo existentes. No crear otra aplicación ni reconstruir el scaffolding.

## Lectura rápida

1. Resolver contratos y medir la base actual.
2. Simplificar los datos de reunión.
3. Modelar dependencias de equipos sin confundirlas con asignaciones.
4. Incorporar «Mío / Mi equipo / Necesita a mi equipo» y vistas por tarea.
5. Incorporar cues con estados y acuses; validar en el Wi-Fi real.

Este roadmap complementa [ROADMAP.md](ROADMAP.md), no reabre sus sprints cerrados. [STATUS.md](STATUS.md) conserva el estado de entrega. El [análisis y resumen originales](producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md) y las [notas del proyecto](archivo/NOTAS-PROYECTO.md) aportan contexto; los ejemplos exploratorios del análisis no amplían por sí solos el alcance de esta etapa.

## 1. Alcance aprobado y límites

| Ahora | Después, sin implementación en esta etapa |
|---|---|
| Vistas Técnica, Música, Pastor y Ujieres derivadas del mismo plan | Teleprompter, navegación por puntos y ajuste automático de tiempos |
| Prioridad contextual y dependencias de equipos | Cambios de setlist/repeticiones musicales durante el vivo |
| Tipos y series buscables/creables; final calculado claro | Capacitación obligatoria y certificación por función |
| Cues «Preparar / Listo / Ejecutar / Recibido» y medición de latencia | Chat completo, transpositor, PDF anotable, pistas/metrónomo |
| Múltiples funciones y permisos, sin rol exclusivo | ProPresenter, WhatsApp y marca blanca multiiglesia |
| Stack existente y endurecimiento medido | Redis, servidor WebSocket propio u otro backend sin evidencia |

**Vista Pastor inicial:** contexto de su actividad, tiempos actuales y siguiente actividad, según permisos. No es el teleprompter ni una nueva pantalla pública de notas. Mensajes individuales privados requieren contrato específico de destinatarios antes de incluirlos; no reutilizar la pantalla de escenario para contenido privado.

**Autorización de este pedido:** crear documentación. La confirmación de dirección no autoriza ejecutar código, migraciones compartidas, push ni despliegues en este turno. Antes de implementar, cerrar los contratos de la unidad correspondiente; Preview y Production mantienen aprobaciones separadas.

## 2. Reglas que no se cambian

- Un único cronograma principal determina orden, inicio y duración. Las vistas conservan la cronología, no reordenan actividades por relevancia.
- Borrador separado del publicado; revisión publicada congelada al iniciar. Los cues no editan el plan ni avanzan automáticamente el bloque.
- Persona, cuenta, función de equipo y permiso de aplicación son conceptos distintos. Una persona puede tener varias funciones y vistas; no crear un campo de rol único que las reemplace.
- Autorización en servidor y RLS por organización/equipo/acción. La UI solo recibe datos permitidos; cambiar de vista nunca concede permisos.
- La agenda pública continúa mostrando solo actividades, horario y duración. Sin dependencias internas, cues, personas, recursos ni notas privadas.
- Dependencias de equipos no crean puestos ni asignaciones y no alteran la fórmula de cobertura. Un «Listo» operativo no confirma un turno.
- Se mantienen historial de rechazos/reemplazos, idempotencia, control de versiones, rollback y cierre explícito.
- Mobile-first, teclado/lector, temas y etiquetas además del color. No convertir tareas de coordinación en sincronización de audio.

## 3. Unidades de ejecución

Todas las casillas representan trabajo pendiente. Cada unidad se divide en commits pequeños con sus pruebas; no mezclar un cambio de esquema, un rediseño amplio y una activación remota en un único paso.

### V2-0 — Cerrar contratos y medir antes de optimizar

**Resultado:** escenarios y criterios verificables antes de tocar la experiencia existente.

**Cómo:**
- [ ] Reconciliar checkout, migraciones y despliegues vigentes de forma read-only; no confundir los checkpoints históricos de docs con el estado actual.
- [ ] Definir matriz persona/equipo/asignación/permiso/vista con casos de varias funciones y lectores sin asignación. Los perfiles visuales no son presets de acceso.
- [ ] Proponer wireframes mobile/desktop de «Mi tarea», filtros y vistas; revisar con el propietario antes de implementar cambios visuales.
- [ ] Definir semántica de dependencias, preparación previa, final calculado y cues, con las decisiones pendientes de la sección 5.
- [ ] Medir avance→pantalla y mensaje→pantalla en varios clientes: p50/p95, máximo, errores, desconexión y recuperación. Registrar cantidad de dispositivos, navegador, red y versión, sin tokens ni contenido privado.
- [ ] Acordar objetivo de latencia y modo degradado según la línea base. No anunciar «instantáneo» ni una latencia garantizada antes del piloto.

**Aceptación:** contratos revisados, baseline reproducible y umbral de aceptación documentado. Medir inicialmente el mecanismo existente; no quitar a ciegas el jitter de hasta 2,5 s ni el polling de respaldo.

### V2-1 — Datos de reunión simples y recuperables

**Resultado:** cargar una reunión sin administrar catálogos desde otra pantalla ni introducir dos fuentes de horario final.

**Cómo:**
- [ ] Reutilizar las entidades existentes de tipos y series con combobox: buscar, seleccionar y ofrecer creación explícita cuando corresponda.
- [ ] Aplicar normalización de nombres y protección contra duplicados/carreras; devolver y seleccionar el ID creado. No guardar texto libre en lugar de una FK.
- [ ] Reautorizar creación en servidor/base. Propuesta de la nota: permiso de planificación; no ampliar automáticamente los privilegios del perfil Editor.
- [ ] Ordenar Tipo, Serie cuando se selecciona/existe, Fecha, Inicio y Finalización.
- [ ] Mostrar finalización calculada desde los bloques, de solo lectura como primera solución propuesta. No agregar un segundo horario editable ni generar Libre automáticamente sin aprobación del contrato.
- [ ] Ocultar el selector de zona horaria y usar la configuración organizacional para nuevas reuniones. Conservar zona e instantes de reuniones/revisiones existentes; cambiar la organización no debe reinterpretar el pasado.
- [ ] Conservar lo escrito, mostrar errores y permitir reintento sin duplicados si falla la creación/selección.

**Aceptación:** crear/seleccionar tipos y series, permisos negativos, nombres duplicados, fallo de red, fechas que cruzan medianoche y guardado/publicación verificados. El cambio no altera la revisión publicada al guardar un borrador.

### V2-2 — Dependencias normalizadas de equipos

**Resultado:** expresar «esta actividad necesita Sonido» sin inventar una persona asignada.

**Cómo:**
- [ ] Diseñar relación actividad–equipo con aislamiento organizacional y unicidad. Vincularla al bloque de una revisión, no a un ID físico que se pierda al copiar snapshots.
- [ ] Reutilizar identidad lógica de bloques y adaptar guardado, clonado de revisiones, publicación y duplicación. Definir explícitamente qué opción de copia incluye dependencias; no copiar confirmaciones ni estados live.
- [ ] Permitir edición solo con planificación autorizada; lectura según acceso vigente a la agenda/equipo. Migración reproducible con RLS, constraints y pruebas de cruces de organización/revisión.
- [ ] Agregar selección de equipos necesarios en el editor con guardado transaccional, versión esperada y rollback.
- [ ] No inferir dependencias reales desde nombres de bloques ni crear vínculos retroactivos automáticamente. Empezar con selección explícita y fixtures ficticios.

**Aceptación:** una actividad puede depender de varios equipos sin asignaciones. Se preservan dependencias al guardar/publicar/duplicar según contrato; borrador no altera publicación; cobertura y confirmaciones mantienen resultados anteriores.

### V2-3 — Prioridad contextual accesible

**Resultado:** reconocer el trabajo relevante sin perder la secuencia de la reunión.

**Cómo:**
- [ ] Calcular «Mío» desde asignaciones vigentes propias de la revisión consultada y «Mi equipo» desde relaciones autorizadas. No contar asignaciones rechazadas/reemplazadas como trabajo propio vigente.
- [ ] Mostrar «Necesita a mi equipo» desde las dependencias explícitas de V2-2. Diferenciar necesidad de asignación y de disponibilidad real.
- [ ] Definir precedencia visual cuando coincidan varias etiquetas: priorizar Mío, conservando información secundaria. No depender solo del color.
- [ ] Ofrecer Mío, Mi equipo y Todo, con un acceso visible a dependencias relevantes; mostrar filtro activo y restauración de Todo.
- [ ] Mantener orden horario y contexto de Ahora/Sigue. Si el filtro oculta actividades, indicarlo; no aparentar continuidad temporal inexistente.
- [ ] Calcular por defecto desde datos actuales; si se guarda una preferencia, reutilizar el aislamiento por cuenta/organización y limpieza al salir. No poner nombres ni información privada en URLs.

**Aceptación:** persona con varios equipos/funciones, sin asignación, rechazada/reemplazada y sin permiso ajeno; claros/oscuros; teclado/lector; estados vacío/error. Los filtros nunca exponen contenido previamente inaccesible.

### V2-4 — Vistas por tarea del mismo cronograma

**Resultado:** mesas de trabajo distintas sin planes ni relojes paralelos.

| Vista | Primera entrega |
|---|---|
| Técnica | Horarios, duraciones, Ahora/Sigue, responsables permitidos y preparación/indicaciones técnicas. Música compacta por defecto; sin letras ni partituras en esta vista. |
| Música | Setlist y recursos ya disponibles, tonalidad y BPM bajo permiso. Sin reproducción, transposición ni anotación PDF nuevas. |
| Pastor | Actividad propia, tiempo, contexto y siguiente actividad. Sin teleprompter, ajuste automático ni notas privadas en escenario. |
| Ujieres | Convocatoria/preparación, recepción, ofrenda y cierre cuando estén definidos en los datos; sin inventar tareas por el nombre del bloque. |

**Cómo:**
- [ ] Crear proyecciones tipadas específicas, reutilizando permisos existentes y consultando solo los campos necesarios. Evitar enviar un snapshot editorial completo y ocultarlo con CSS.
- [ ] Habilitar todas las vistas autorizadas de una persona, con selector accesible; ni el nombre de la vista ni una preferencia del cliente autorizan lecturas/escrituras.
- [ ] Mostrar preparaciones como referencias relativas al bloque principal; no modificar su duración ni crear un segundo calendario editable. El modelo de esas referencias debe cerrarse en V2-0.
- [ ] Construir primero un piloto de Técnica y extender el patrón a Música, Ujieres y Pastor. Sincronizar el contexto live con el mismo estado maestro.
- [ ] Permitir impresión de lo visible bajo permisos, reutilizando impresión existente; otros formatos/exportaciones no son requisito de esta primera entrega.

**Aceptación:** al modificar y publicar el plan antes de iniciar, todas las vistas autorizadas reflejan los mismos horarios. Sin edición independiente de orden/duración. Pruebas de URLs directas y de payloads, además de renderizado. Vista escenario pública a sus lectores conserva su proyección segura.

### V2-5 — Coordinación en vivo con cues y acuses

**Resultado:** instrucciones operativas claras, con estado verificable y sin prometer recepción cuando solo hubo envío.

**Cómo:**
- [ ] Mantener el motor transaccional existente. Diseñar un estado operativo separado para cues ligados a reunión/bloque publicado y equipo destinatario; sin cambiar el plan congelado.
- [ ] Definir «Preparar» y «Ejecutar» como acciones del operador autorizado; «Listo» como respuesta del equipo autorizado; «Recibido» como acuse explícito del destinatario. Separar estados por destinatario de los del equipo: recibir no significa estar listo ni haber ejecutado.
- [ ] Documentar quién puede responder por un equipo, qué personas son destinatarias y qué ocurre con reemplazos, cuentas suspendidas, varios equipos y operadores concurrentes.
- [ ] Persistir ID de solicitud, versión/secuencia, actor, fechas del servidor, destinatarios y vencimiento/cancelación. Reintentos no duplican ejecución; mensajes fuera de orden no retroceden estado.
- [ ] Evaluar Broadcast privado frente al mecanismo actual con la línea base de V2-0. Solo anunciar cambios confirmados por servidor; un broadcast no constituye una autorización ni un commit.
- [ ] Reconsultar un snapshot autorizado al reconectar o detectar saltos de versión. Mantener fallback; si se difunden datos sensibles, contemplar revocación de permisos de canales ya conectados, no solo autorización al unirse.
- [ ] Mostrar conexión y última sincronización. No encolar Ejecutar offline ni reproducir automáticamente cues vencidos al volver; distinguir pendiente de acuse, sin conexión y vencido.
- [ ] Medir nuevamente p50/p95 y errores bajo carga esperada. Revisar el objetivo acordado antes del piloto; una mejora en laboratorio no equivale a garantía en el templo.

**Aceptación:** dos operadores no ejecutan dos veces por carrera/reintento; destinatarios correctos; acuses no falsificables; aislamiento cross-org/equipo; recepción fuera de orden, reconexión, expiración y cierre probados. No modifica confirmaciones ni genera correos/push nuevos. El piloto se limita a personas con la app abierta.

### V2-6 — Regresión, Preview y piloto

- [ ] Lint, typecheck, unitarias, integración SQL/RLS y build verdes por unidad.
- [ ] E2E mobile/desktop con varias cuentas y funciones, teclado, temas, accesibilidad, PWA y prefijo `/crono`.
- [ ] Preservar editor drag/rollback, publicación, cobertura/críticos, confirmaciones/reemplazos, recursos privados, reloj/ETA/cierre y feedback +10 min.
- [ ] Probar revisión publicada y borrador con distintos datos y demostrar que público y vistas internas no reciben campos prohibidos.
- [ ] Migraciones compartidas solo tras autorización expresa, inventario y compatibilidad con Production; sin seeds generales ni alteraciones de otros Supabase.
- [ ] Desplegar primero Preview autorizado y verificar fuente, migraciones y rutas. No atribuir QA remota a una suite local.
- [ ] Piloto con planificación, Técnica, Música, Ujieres y Pastor en Wi-Fi real, incluyendo caída y recuperación. Registrar bloqueantes, dispositivos y latencias sin datos privados.
- [ ] Promover Production solo tras aceptación y autorización separada. Rollback de aplicación compatible; conservar datos y migraciones aditivas, no borrar historia operativa.

**Cierre:** evidencias en STATUS, limitaciones explícitas y ninguna aceptación física declarada por el solo hecho de pasar E2E.

## 4. Orden y dependencias

```text
V2-0 Contratos + baseline
  ├─ V2-1 Datos de reunión
  └─ V2-2 Dependencias → V2-3 Prioridad → V2-4 Vistas
V2-0 + V2-2 + contratos/vistas piloto → V2-5 Cues
Cada unidad → regresión local; conjunto → V2-6 Preview y piloto
```

**Primera unidad de producto recomendada:** V2-1, por su impacto directo y alcance acotado. En la operación, empezar por Técnica, aprender del piloto y extender el patrón. Las estimaciones del análisis son orientativas y no incluyen automáticamente todos los contratos de este roadmap; estimar cada unidad al cerrarlos.

## 5. Decisiones propuestas a cerrar antes de codificar

| Tema | Propuesta inicial | Gate |
|---|---|---|
| Finalización | Calculada, no editable; sin crear Libre automáticamente | Revisar interacción con el propietario en V2-0/V2-1 |
| Dependencias | Por bloque/revisión, separadas de puestos y cobertura | Definir copia/duplicación, lectura y permiso de edición |
| Preparación previa | Referencia relativa al bloque, nunca otra fuente de horario | Definir campos y qué se publica internamente |
| Relevancia | Cálculo desde asignaciones, equipos y dependencias vigentes | Acordar precedencia/filtros sin perder cronología |
| Respuesta de equipo | Persona autorizada responde por su equipo | Fijar capacidad exacta; pertenecer no concede operación global |
| Cues | Estados por cue y destinatario, con vencimiento y auditoría | Fijar transición/cancelación y compatibilidad de clientes |
| Transporte | Reusar Supabase y comparar alternativas con datos | Acordar umbral de latencia y fallback antes de declarar entrega |

No se convierten estas propuestas técnicas en decisiones finales por estar escritas. Si un contrato requiere ampliar permisos o alcance, registrarlo en DECISIONS antes de implementar.
